import { z } from "zod";
import { MEMORY_CATEGORIES } from "@/lib/memory/constants";

export const createMemorySchema = z.object({
  content: z.string().min(1).max(10000),
  category: z.enum(MEMORY_CATEGORIES).default("MISC"),
  source: z.enum(["MANUAL", "CONVERSATION", "TOOL", "SYSTEM"]).default("MANUAL"),
  conversationId: z.string().optional(),
  importance: z.number().min(0).max(1).optional(),
  isPinned: z.boolean().optional(),
});

export const updateMemorySchema = z.object({
  content: z.string().min(1).max(10000).optional(),
  category: z.enum(MEMORY_CATEGORIES).optional(),
  importance: z.number().min(0).max(1).optional(),
  isPinned: z.boolean().optional(),
});

export const listMemoriesSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  category: z.enum(MEMORY_CATEGORIES).optional(),
  pinned: z.coerce.boolean().optional(),
});

export type CreateMemoryInput = z.infer<typeof createMemorySchema>;
export type UpdateMemoryInput = z.infer<typeof updateMemorySchema>;
export type ListMemoriesInput = z.infer<typeof listMemoriesSchema>;
