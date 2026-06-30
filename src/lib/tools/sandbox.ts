const BLOCKED_HOSTS = new Set([
  "localhost",
  "127.0.0.1",
  "0.0.0.0",
  "::1",
]);

const PRIVATE_IP_RE =
  /^(10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.|169\.254\.)/;

export function assertSafeUrl(urlString: string): URL {
  let url: URL;
  try {
    url = new URL(urlString);
  } catch {
    throw new Error("Invalid URL");
  }

  if (!["http:", "https:"].includes(url.protocol)) {
    throw new Error("Only HTTP(S) URLs are allowed");
  }

  const host = url.hostname.toLowerCase();
  if (BLOCKED_HOSTS.has(host) || host.endsWith(".local")) {
    throw new Error("Private or local URLs are not allowed");
  }

  if (PRIVATE_IP_RE.test(host)) {
    throw new Error("Private network URLs are not allowed");
  }

  return url;
}

export async function safeFetch(
  urlString: string,
  options: RequestInit & { maxBytes?: number; timeoutMs?: number } = {}
): Promise<Response> {
  const url = assertSafeUrl(urlString);
  const { maxBytes = 512_000, timeoutMs = 10_000, ...init } = options;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url.toString(), {
      ...init,
      signal: controller.signal,
      redirect: "follow",
    });

    const length = Number(res.headers.get("content-length") ?? 0);
    if (length > maxBytes) {
      throw new Error(`Response too large (max ${maxBytes} bytes)`);
    }

    return res;
  } finally {
    clearTimeout(timer);
  }
}

export async function readResponseText(
  res: Response,
  maxBytes = 512_000
): Promise<string> {
  const text = await res.text();
  if (text.length > maxBytes) {
    throw new Error(`Response body too large (max ${maxBytes} bytes)`);
  }
  return text;
}

export function safeMathEvaluate(expression: string): number {
  const sanitized = expression.replace(/\s+/g, "");
  if (!/^[0-9+\-*/().%^]+$/.test(sanitized)) {
    throw new Error("Expression contains invalid characters");
  }
  if (sanitized.length > 200) {
    throw new Error("Expression too long");
  }

  // eslint-disable-next-line no-new-func
  const fn = new Function(`"use strict"; return (${sanitized});`);
  const result = fn();
  if (typeof result !== "number" || !Number.isFinite(result)) {
    throw new Error("Expression did not evaluate to a finite number");
  }
  return result;
}

export async function runSandboxed<T>(
  fn: () => Promise<T>,
  timeoutMs = 15_000
): Promise<T> {
  return Promise.race([
    fn(),
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error("Tool execution timed out")), timeoutMs)
    ),
  ]);
}
