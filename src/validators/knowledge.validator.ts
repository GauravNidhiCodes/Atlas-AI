import { z } from "zod";

export const listKnowledgeSchema = z.object({
  status: z.enum(["PENDING", "PROCESSING", "INDEXED", "FAILED"]).optional(),
});

export type ListKnowledgeInput = z.infer<typeof listKnowledgeSchema>;
