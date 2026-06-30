import { z } from "zod";

export const updateAgentToolSchema = z.object({
  isEnabled: z.boolean(),
});

export const listExecutionsSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const createMcpServerSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  url: z.string().url(),
  transport: z.enum(["HTTP", "SSE"]).optional(),
  authToken: z.string().optional(),
  headers: z.record(z.string(), z.string()).optional(),
});

export const updateMcpServerSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional(),
  url: z.string().url().optional(),
  authToken: z.string().optional(),
  isEnabled: z.boolean().optional(),
});
