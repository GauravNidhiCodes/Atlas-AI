import { z } from "zod";

export const createMemorySchema = z.object({
  content: z.string().min(1).max(10000),
  type: z.enum(["CONVERSATION", "LONG_TERM", "PINNED", "KNOWLEDGE"]).default("LONG_TERM"),
  source: z.enum(["MANUAL", "CONVERSATION", "TOOL", "SYSTEM"]).default("MANUAL"),
  conversationId: z.string().optional(),
  tags: z.array(z.string()).optional(),
  importance: z.number().min(0).max(1).optional(),
  isPinned: z.boolean().optional(),
});

export const updateMemorySchema = z.object({
  content: z.string().min(1).max(10000).optional(),
  type: z.enum(["CONVERSATION", "LONG_TERM", "PINNED", "KNOWLEDGE"]).optional(),
  tags: z.array(z.string()).optional(),
  importance: z.number().min(0).max(1).optional(),
  isPinned: z.boolean().optional(),
});

export const listMemoriesSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  type: z.enum(["CONVERSATION", "LONG_TERM", "PINNED", "KNOWLEDGE"]).optional(),
  pinned: z.coerce.boolean().optional(),
});

export type CreateMemoryInput = z.infer<typeof createMemorySchema>;
export type UpdateMemoryInput = z.infer<typeof updateMemorySchema>;
export type ListMemoriesInput = z.infer<typeof listMemoriesSchema>;
