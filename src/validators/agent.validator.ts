import { z } from "zod";

export const createAgentSchema = z.object({
  name: z.string().min(1, "Name is required").max(64),
  description: z.string().max(500).optional(),
  goal: z.string().max(1000).optional(),
  systemPrompt: z.string().max(10000).optional(),
  personality: z.string().max(500).optional(),
  temperature: z.number().min(0).max(2),
  model: z.string(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  icon: z.string(),
});

export const updateAgentSchema = createAgentSchema.partial();

export const listAgentsSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  status: z.enum(["active", "archived", "all"]).default("active"),
  sort: z.enum(["createdAt", "updatedAt", "name"]).default("updatedAt"),
  order: z.enum(["asc", "desc"]).default("desc"),
});

export type CreateAgentInput = z.infer<typeof createAgentSchema>;
export type UpdateAgentInput = z.infer<typeof updateAgentSchema>;
export type ListAgentsInput = z.infer<typeof listAgentsSchema>;
