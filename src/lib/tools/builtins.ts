import { randomUUID } from "crypto";
import { z } from "zod";
import { registerTool } from "./registry";
import type { RegistryTool, ToolResult } from "./types";
import { readResponseText, safeFetch, safeMathEvaluate } from "./sandbox";

function ok(output: unknown): ToolResult {
  return { success: true, output, durationMs: 0 };
}

function fail(error: string): ToolResult {
  return { success: false, output: null, error, durationMs: 0 };
}

export const calculatorTool: RegistryTool<{ expression: string }> = {
  id: "calculator",
  name: "calculator",
  description: "Evaluate mathematical expressions safely (supports +, -, *, /, %, ^, parentheses)",
  icon: "calculator",
  category: "utility",
  permissions: ["compute"],
  inputSchema: z.object({
    expression: z.string().describe("Mathematical expression to evaluate"),
  }),
  async execute({ expression }) {
    try {
      const result = safeMathEvaluate(expression.replace(/\^/g, "**"));
      return ok({ expression, result });
    } catch (error) {
      return fail(error instanceof Error ? error.message : "Calculation failed");
    }
  },
};

export const webSearchTool: RegistryTool<{ query: string; limit?: number }> = {
  id: "web_search",
  name: "web_search",
  description: "Search the web for current information using DuckDuckGo",
  icon: "search",
  category: "search",
  permissions: ["network", "external_api"],
  inputSchema: z.object({
    query: z.string().describe("Search query"),
    limit: z.number().min(1).max(5).optional().describe("Max results"),
  }),
  async execute({ query, limit = 3 }) {
    try {
      const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_redirect=1`;
      const res = await safeFetch(url, { timeoutMs: 8_000 });
      const data = (await res.json()) as {
        AbstractText?: string;
        AbstractURL?: string;
        RelatedTopics?: Array<{ Text?: string; FirstURL?: string }>;
      };

      const results: Array<{ title: string; url: string; snippet: string }> = [];

      if (data.AbstractText) {
        results.push({
          title: query,
          url: data.AbstractURL ?? "",
          snippet: data.AbstractText,
        });
      }

      for (const topic of data.RelatedTopics ?? []) {
        if (results.length >= limit) break;
        if (topic.Text && topic.FirstURL) {
          results.push({
            title: topic.Text.split(" - ")[0] ?? topic.Text,
            url: topic.FirstURL,
            snippet: topic.Text,
          });
        }
      }

      return ok({ query, results, count: results.length });
    } catch (error) {
      return fail(error instanceof Error ? error.message : "Search failed");
    }
  },
};

export const datetimeTool: RegistryTool<{ timezone?: string; format?: string }> = {
  id: "datetime",
  name: "datetime",
  description: "Get the current date and time, optionally in a specific timezone",
  icon: "clock",
  category: "utility",
  permissions: [],
  inputSchema: z.object({
    timezone: z.string().optional().describe("IANA timezone e.g. America/New_York"),
    format: z.enum(["iso", "locale"]).optional(),
  }),
  async execute({ timezone, format = "iso" }) {
    const now = new Date();
    try {
      const formatted =
        format === "locale"
          ? now.toLocaleString("en-US", { timeZone: timezone ?? "UTC" })
          : timezone
            ? new Intl.DateTimeFormat("en-CA", {
                timeZone: timezone,
                year: "numeric",
                month: "2-digit",
                day: "2-digit",
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
                hour12: false,
              }).format(now)
            : now.toISOString();

      return ok({
        utc: now.toISOString(),
        formatted,
        timezone: timezone ?? "UTC",
        unix: Math.floor(now.getTime() / 1000),
      });
    } catch (error) {
      return fail(error instanceof Error ? error.message : "Invalid timezone");
    }
  },
};

export const weatherTool: RegistryTool<{ location: string; units?: "celsius" | "fahrenheit" }> = {
  id: "weather",
  name: "weather",
  description: "Get current weather for a city or location",
  icon: "cloud",
  category: "utility",
  permissions: ["network", "external_api"],
  inputSchema: z.object({
    location: z.string().describe("City name or location"),
    units: z.enum(["celsius", "fahrenheit"]).optional(),
  }),
  async execute({ location, units = "celsius" }) {
    try {
      const geoRes = await safeFetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(location)}&count=1`
      );
      const geo = (await geoRes.json()) as {
        results?: Array<{ name: string; latitude: number; longitude: number; country: string }>;
      };
      const place = geo.results?.[0];
      if (!place) return fail(`Location not found: ${location}`);

      const tempUnit = units === "fahrenheit" ? "fahrenheit" : "celsius";
      const wxRes = await safeFetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&temperature_unit=${tempUnit}`
      );
      const wx = (await wxRes.json()) as {
        current: {
          temperature_2m: number;
          relative_humidity_2m: number;
          weather_code: number;
          wind_speed_10m: number;
        };
      };

      return ok({
        location: `${place.name}, ${place.country}`,
        temperature: wx.current.temperature_2m,
        unit: tempUnit,
        humidity: wx.current.relative_humidity_2m,
        windSpeed: wx.current.wind_speed_10m,
        weatherCode: wx.current.weather_code,
      });
    } catch (error) {
      return fail(error instanceof Error ? error.message : "Weather lookup failed");
    }
  },
};

export const urlFetcherTool: RegistryTool<{ url: string; extractText?: boolean }> = {
  id: "url_fetcher",
  name: "url_fetcher",
  description: "Fetch content from a public HTTP(S) URL (blocks private networks)",
  icon: "globe",
  category: "search",
  permissions: ["network"],
  inputSchema: z.object({
    url: z.string().url().describe("Public URL to fetch"),
    extractText: z.boolean().optional().describe("Strip HTML tags from response"),
  }),
  async execute({ url, extractText = true }) {
    try {
      const res = await safeFetch(url, { timeoutMs: 10_000, maxBytes: 256_000 });
      const contentType = res.headers.get("content-type") ?? "";
      let body = await readResponseText(res, 256_000);

      if (extractText && contentType.includes("html")) {
        body = body
          .replace(/<script[\s\S]*?<\/script>/gi, "")
          .replace(/<style[\s\S]*?<\/style>/gi, "")
          .replace(/<[^>]+>/g, " ")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 8000);
      }

      return ok({
        url,
        status: res.status,
        contentType,
        content: body.slice(0, 8000),
        length: body.length,
      });
    } catch (error) {
      return fail(error instanceof Error ? error.message : "Fetch failed");
    }
  },
};

export const markdownReaderTool: RegistryTool<{ content: string; action?: "parse" | "to_text" }> = {
  id: "markdown_reader",
  name: "markdown_reader",
  description: "Parse markdown content and extract structure (headings, links, code blocks)",
  icon: "file-text",
  category: "data",
  permissions: [],
  inputSchema: z.object({
    content: z.string().describe("Markdown text to parse"),
    action: z.enum(["parse", "to_text"]).optional(),
  }),
  async execute({ content, action = "parse" }) {
    const headings = [...content.matchAll(/^(#{1,6})\s+(.+)$/gm)].map((m) => ({
      level: m[1].length,
      text: m[2].trim(),
    }));
    const links = [...content.matchAll(/\[([^\]]+)\]\(([^)]+)\)/g)].map((m) => ({
      text: m[1],
      url: m[2],
    }));
    const codeBlocks = [...content.matchAll(/```[\w]*\n([\s\S]*?)```/g)].map((m) =>
      m[1].trim().slice(0, 500)
    );

    if (action === "to_text") {
      const plain = content
        .replace(/```[\s\S]*?```/g, "")
        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
        .replace(/^#{1,6}\s+/gm, "")
        .replace(/[*_~`]/g, "")
        .trim();
      return ok({ plainText: plain, wordCount: plain.split(/\s+/).length });
    }

    return ok({ headings, links, codeBlockCount: codeBlocks.length, codeBlocks: codeBlocks.slice(0, 5) });
  },
};

export const jsonFormatterTool: RegistryTool<{ input: string; action?: "format" | "minify" | "validate" }> = {
  id: "json_formatter",
  name: "json_formatter",
  description: "Format, minify, or validate JSON strings",
  icon: "braces",
  category: "development",
  permissions: [],
  inputSchema: z.object({
    input: z.string().describe("JSON string"),
    action: z.enum(["format", "minify", "validate"]).optional(),
  }),
  async execute({ input, action = "format" }) {
    try {
      const parsed = JSON.parse(input);
      if (action === "validate") {
        return ok({ valid: true, type: Array.isArray(parsed) ? "array" : typeof parsed });
      }
      const output =
        action === "minify" ? JSON.stringify(parsed) : JSON.stringify(parsed, null, 2);
      return ok({ output, action });
    } catch (error) {
      if (action === "validate") {
        return ok({ valid: false, error: error instanceof Error ? error.message : "Invalid JSON" });
      }
      return fail(error instanceof Error ? error.message : "Invalid JSON");
    }
  },
};

export const uuidGeneratorTool: RegistryTool<{ count?: number; version?: "v4" }> = {
  id: "uuid_generator",
  name: "uuid_generator",
  description: "Generate random UUID v4 identifiers",
  icon: "hash",
  category: "utility",
  permissions: [],
  inputSchema: z.object({
    count: z.number().min(1).max(10).optional(),
    version: z.enum(["v4"]).optional(),
  }),
  async execute({ count = 1 }) {
    const uuids = Array.from({ length: count }, () => randomUUID());
    return ok({ uuids, count: uuids.length });
  },
};

export const textSummarizerTool: RegistryTool<{ text: string; maxSentences?: number }> = {
  id: "text_summarizer",
  name: "text_summarizer",
  description: "Extractively summarize text by selecting the most important sentences",
  icon: "text",
  category: "utility",
  permissions: ["compute"],
  inputSchema: z.object({
    text: z.string().describe("Text to summarize"),
    maxSentences: z.number().min(1).max(10).optional(),
  }),
  async execute({ text, maxSentences = 3 }) {
    const sentences = text
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 20);

    if (sentences.length === 0) {
      return ok({ summary: text.slice(0, 300), sentenceCount: 0 });
    }

    const wordFreq = new Map<string, number>();
    const words = text.toLowerCase().match(/\b[a-z]{4,}\b/g) ?? [];
    for (const w of words) {
      wordFreq.set(w, (wordFreq.get(w) ?? 0) + 1);
    }

    const scored = sentences.map((sentence, index) => {
      const tokens = sentence.toLowerCase().match(/\b[a-z]{4,}\b/g) ?? [];
      const score = tokens.reduce((sum, t) => sum + (wordFreq.get(t) ?? 0), 0);
      return { sentence, score, index };
    });

    scored.sort((a, b) => b.score - a.score || a.index - b.index);
    const top = scored.slice(0, maxSentences).sort((a, b) => a.index - b.index);
    const summary = top.map((s) => s.sentence).join(" ");

    return ok({
      summary,
      originalLength: text.length,
      summaryLength: summary.length,
      sentencesUsed: top.length,
    });
  },
};

export const BUILTIN_TOOLS: RegistryTool[] = [
  calculatorTool,
  webSearchTool,
  datetimeTool,
  weatherTool,
  urlFetcherTool,
  markdownReaderTool,
  jsonFormatterTool,
  uuidGeneratorTool,
  textSummarizerTool,
];

export function registerBuiltinTools(): void {
  for (const tool of BUILTIN_TOOLS) {
    registerTool(tool);
  }
}
