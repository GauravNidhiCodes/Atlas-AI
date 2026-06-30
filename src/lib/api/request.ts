import { NextRequest } from "next/server";
import { getSessionUser, type SessionUser } from "@/lib/auth/session";
import { UnauthorizedError } from "@/lib/errors";
import { RateLimitError } from "@/lib/errors";

const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    throw new UnauthorizedError();
  }
  return user;
}

export function getClientMeta(request: NextRequest): {
  ipAddress?: string;
  userAgent?: string;
} {
  return {
    ipAddress:
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      request.headers.get("x-real-ip") ??
      undefined,
    userAgent: request.headers.get("user-agent") ?? undefined,
  };
}

export function rateLimit(
  key: string,
  limit: number,
  windowMs: number
): void {
  const now = Date.now();
  const entry = rateLimitStore.get(key);

  if (!entry || now > entry.resetAt) {
    rateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }

  entry.count += 1;
  if (entry.count > limit) {
    throw new RateLimitError();
  }
}

export function sanitizeString(input: string, maxLength = 10000): string {
  return input.trim().slice(0, maxLength);
}
