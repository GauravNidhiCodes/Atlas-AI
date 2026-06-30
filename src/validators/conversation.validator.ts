import { z } from "zod";

export const createConversationSchema = z.object({
  title: z.string().max(200).optional(),
});

export const listConversationsSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  search: z.string().max(200).optional(),
});

export const updateConversationSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  pinned: z.boolean().optional(),
});

export const chatMessageSchema = z.object({
  content: z.string().min(1, "Message cannot be empty").max(32000),
  conversationId: z.string().optional(),
});

export const sendMessageSchema = z.object({
  content: z.string().min(1, "Message cannot be empty").max(32000),
});

export const updateMessageSchema = z.object({
  content: z.string().min(1, "Message cannot be empty").max(32000),
});

export const messageReactionSchema = z.object({
  reaction: z.enum(["up", "down"]).nullable(),
});

export const saveIncompleteMessageSchema = z.object({
  content: z.string().max(32000),
});

export type CreateConversationInput = z.infer<typeof createConversationSchema>;
export type ListConversationsInput = z.infer<typeof listConversationsSchema>;
export type UpdateConversationInput = z.infer<typeof updateConversationSchema>;
export type ChatMessageInput = z.infer<typeof chatMessageSchema>;
export type SendMessageInput = z.infer<typeof sendMessageSchema>;
export type UpdateMessageInput = z.infer<typeof updateMessageSchema>;
export type MessageReactionInput = z.infer<typeof messageReactionSchema>;
export type SaveIncompleteMessageInput = z.infer<typeof saveIncompleteMessageSchema>;
