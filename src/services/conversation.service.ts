import { NotFoundError } from "@/lib/errors";
import { logActivity, ActivityActions } from "@/lib/logging/activity";
import { getPaginationMeta } from "@/lib/api/validation";
import { agentRepository } from "@/repositories/agent.repository";
import { conversationRepository } from "@/repositories/conversation.repository";
import { messageRepository } from "@/repositories/message.repository";
import type {
  CreateConversationInput,
  ListConversationsInput,
  ChatMessageInput,
} from "@/validators/conversation.validator";

function generateTitle(content: string): string {
  const trimmed = content.trim().slice(0, 60);
  return trimmed.length > 0 ? trimmed : "New conversation";
}

async function requireAgent(agentId: string, userId: string) {
  const agent = await agentRepository.findById(agentId, userId);
  if (!agent) throw new NotFoundError("Agent");
  return agent;
}

export const conversationService = {
  async list(agentId: string, userId: string, input: ListConversationsInput) {
    await requireAgent(agentId, userId);
    const [conversations, total] = await conversationRepository.list(
      agentId,
      userId,
      input
    );
    return {
      conversations,
      pagination: getPaginationMeta(total, input.page, input.limit),
    };
  },

  async getById(conversationId: string, userId: string) {
    const conversation = await conversationRepository.findById(
      conversationId,
      userId
    );
    if (!conversation) throw new NotFoundError("Conversation");
    return conversation;
  },

  async create(agentId: string, userId: string, input: CreateConversationInput) {
    await requireAgent(agentId, userId);

    const conversation = await conversationRepository.create({
      title: input.title ?? "New conversation",
      agent: { connect: { id: agentId } },
      user: { connect: { id: userId } },
    });

    await logActivity({
      userId,
      agentId,
      action: ActivityActions.CONVERSATION_STARTED,
      resource: "conversation",
      resourceId: conversation.id,
    });

    return conversation;
  },

  async prepareChat(
    agentId: string,
    userId: string,
    input: ChatMessageInput
  ) {
    const agent = await requireAgent(agentId, userId);

    let conversationId = input.conversationId;
    if (!conversationId) {
      const conversation = await conversationRepository.create({
        title: generateTitle(input.content),
        agent: { connect: { id: agentId } },
        user: { connect: { id: userId } },
      });
      conversationId = conversation.id;

      await logActivity({
        userId,
        agentId,
        action: ActivityActions.CONVERSATION_STARTED,
        resource: "conversation",
        resourceId: conversationId,
      });
    } else {
      const existing = await conversationRepository.findById(
        conversationId,
        userId
      );
      if (!existing) throw new NotFoundError("Conversation");
    }

    const userMessage = await messageRepository.create({
      conversationId,
      role: "USER",
      content: input.content,
    });

    await logActivity({
      userId,
      agentId,
      action: ActivityActions.MESSAGE_CREATED,
      resource: "message",
      resourceId: userMessage.id,
      metadata: { role: "USER", conversationId },
    });

    const history = await messageRepository.getRecentHistory(conversationId);
    const conversationHistory = history
      .reverse()
      .slice(0, -1)
      .map((m) => ({
        role: m.role.toLowerCase() as "user" | "assistant",
        content: m.content,
      }));

    return {
      agent,
      conversationId,
      conversationHistory,
    };
  },

  async saveAssistantMessage(
    conversationId: string,
    userId: string,
    agentId: string,
    content: string,
    metrics?: { tokenCount?: number; latencyMs?: number }
  ) {
    const message = await messageRepository.create({
      conversationId,
      role: "ASSISTANT",
      content,
      tokenCount: metrics?.tokenCount,
      latencyMs: metrics?.latencyMs,
    });

    await conversationRepository.touch(conversationId);

    await logActivity({
      userId,
      agentId,
      action: ActivityActions.MESSAGE_CREATED,
      resource: "message",
      resourceId: message.id,
      metadata: { role: "ASSISTANT", conversationId },
    });

    return message;
  },
};
