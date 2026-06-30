import { z } from "zod";

export const createConversationSchema = z.object({
  title: z.string().max(200).optional(),
});

export const listConversationsSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const chatMessageSchema = z.object({
  content: z.string().min(1, "Message cannot be empty").max(32000),
  conversationId: z.string().optional(),
});

export type CreateConversationInput = z.infer<typeof createConversationSchema>;
export type ListConversationsInput = z.infer<typeof listConversationsSchema>;
export type ChatMessageInput = z.infer<typeof chatMessageSchema>;
