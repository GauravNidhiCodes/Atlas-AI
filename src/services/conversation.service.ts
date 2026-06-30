import { NotFoundError, ValidationError } from "@/lib/errors";
import { logActivity, ActivityActions } from "@/lib/logging/activity";
import { getPaginationMeta } from "@/lib/api/validation";
import { generateConversationTitle } from "@/lib/ai/title-generator";
import { agentRepository } from "@/repositories/agent.repository";
import { conversationRepository } from "@/repositories/conversation.repository";
import { messageRepository } from "@/repositories/message.repository";
import type {
  CreateConversationInput,
  ListConversationsInput,
  ChatMessageInput,
  SendMessageInput,
  UpdateConversationInput,
  UpdateMessageInput,
  MessageReactionInput,
  SaveIncompleteMessageInput,
} from "@/validators/conversation.validator";
import type { Prisma } from "@prisma/client";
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
    const [rows, total] = await conversationRepository.list(
      agentId,
      userId,
      input
    );
    const conversations = [...rows].sort((a, b) => {
      const aPinned = a.pinnedAt ? 1 : 0;
      const bPinned = b.pinnedAt ? 1 : 0;
      if (aPinned !== bPinned) return bPinned - aPinned;
      return b.updatedAt.getTime() - a.updatedAt.getTime();
    });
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

  async getByIdForAgent(
    agentId: string,
    conversationId: string,
    userId: string
  ) {
    await requireAgent(agentId, userId);
    const conversation = await conversationRepository.findByIdForAgent(
      conversationId,
      agentId,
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
    metrics?: { tokenCount?: number; latencyMs?: number },
    metadata?: Record<string, unknown>
  ) {
    const message = await messageRepository.create({
      conversationId,
      role: "ASSISTANT",
      content,
      tokenCount: metrics?.tokenCount,
      latencyMs: metrics?.latencyMs,
      metadata: (metadata as Prisma.InputJsonValue) ?? undefined,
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

    void this.maybeAutoTitle(conversationId, userId, agentId);

    return message;
  },

  async maybeAutoTitle(
    conversationId: string,
    userId: string,
    agentId: string
  ) {
    try {
      const conversation = await conversationRepository.findByIdForAgent(
        conversationId,
        agentId,
        userId
      );
      if (!conversation || conversation.messages.length > 2) return;

      const firstUser = conversation.messages.find((m) => m.role === "USER");
      if (!firstUser) return;

      const agent = await agentRepository.findById(agentId, userId);
      if (!agent) return;

      const title = await generateConversationTitle(
        firstUser.content,
        agent.model
      );
      await conversationRepository.updateTitle(conversationId, title);
    } catch {
      // Non-critical — title stays as-is
    }
  },

  async updateConversation(
    agentId: string,
    conversationId: string,
    userId: string,
    input: UpdateConversationInput
  ) {
    await requireAgent(agentId, userId);
    const existing = await conversationRepository.findByIdForAgent(
      conversationId,
      agentId,
      userId
    );
    if (!existing) throw new NotFoundError("Conversation");

    const data: { title?: string; pinnedAt?: Date | null } = {};
    if (input.title !== undefined) data.title = input.title;
    if (input.pinned !== undefined) {
      data.pinnedAt = input.pinned ? new Date() : null;
    }

    await conversationRepository.update(conversationId, userId, data);
    return conversationRepository.findByIdForAgent(
      conversationId,
      agentId,
      userId
    );
  },

  async deleteConversation(
    agentId: string,
    conversationId: string,
    userId: string
  ) {
    await requireAgent(agentId, userId);
    const result = await conversationRepository.delete(conversationId, userId);
    if (result.count === 0) throw new NotFoundError("Conversation");
    return { deleted: true };
  },

  async updateUserMessage(
    agentId: string,
    conversationId: string,
    messageId: string,
    userId: string,
    input: UpdateMessageInput
  ) {
    await requireAgent(agentId, userId);
    const conversation = await conversationRepository.findByIdForAgent(
      conversationId,
      agentId,
      userId
    );
    if (!conversation) throw new NotFoundError("Conversation");

    const message = await messageRepository.findById(messageId, conversationId);
    if (!message) throw new NotFoundError("Message");
    if (message.role !== "USER") {
      throw new ValidationError("Only user messages can be edited");
    }

    const updated = await messageRepository.update(messageId, {
      content: input.content,
      metadata: {
        ...(typeof message.metadata === "object" && message.metadata
          ? (message.metadata as Record<string, unknown>)
          : {}),
        editedAt: new Date().toISOString(),
      },
    });

    await messageRepository.deleteAfter(conversationId, message.createdAt);
    await conversationRepository.touch(conversationId);

    return updated;
  },

  async setMessageReaction(
    agentId: string,
    conversationId: string,
    messageId: string,
    userId: string,
    input: MessageReactionInput
  ) {
    await requireAgent(agentId, userId);
    const conversation = await conversationRepository.findByIdForAgent(
      conversationId,
      agentId,
      userId
    );
    if (!conversation) throw new NotFoundError("Conversation");

    const message = await messageRepository.findById(messageId, conversationId);
    if (!message) throw new NotFoundError("Message");
    if (message.role !== "ASSISTANT") {
      throw new ValidationError("Reactions are only supported on assistant messages");
    }

    const existingMeta =
      typeof message.metadata === "object" && message.metadata
        ? (message.metadata as Record<string, unknown>)
        : {};

    const metadata = { ...existingMeta, reaction: input.reaction };

    return messageRepository.update(messageId, { metadata });
  },

  async saveIncompleteAssistant(
    agentId: string,
    conversationId: string,
    userId: string,
    input: SaveIncompleteMessageInput
  ) {
    await requireAgent(agentId, userId);
    const conversation = await conversationRepository.findByIdForAgent(
      conversationId,
      agentId,
      userId
    );
    if (!conversation) throw new NotFoundError("Conversation");
    if (!input.content.trim()) throw new ValidationError("Content is required");

    const lastAssistant = await messageRepository.findLastByRole(
      conversationId,
      "ASSISTANT"
    );

    if (lastAssistant?.metadata && typeof lastAssistant.metadata === "object") {
      const meta = lastAssistant.metadata as Record<string, unknown>;
      if (meta.incomplete) {
        return messageRepository.update(lastAssistant.id, {
          content: input.content,
        });
      }
    }

    return messageRepository.create({
      conversationId,
      role: "ASSISTANT",
      content: input.content,
      metadata: { incomplete: true },
    });
  },

  async getContinueContext(
    agentId: string,
    conversationId: string,
    messageId: string,
    userId: string
  ) {
    const agent = await requireAgent(agentId, userId);
    const conversation = await conversationRepository.findByIdForAgent(
      conversationId,
      agentId,
      userId
    );
    if (!conversation) throw new NotFoundError("Conversation");

    const incomplete = await messageRepository.findById(
      messageId,
      conversationId
    );
    if (!incomplete || incomplete.role !== "ASSISTANT") {
      throw new NotFoundError("Message");
    }

    const meta =
      typeof incomplete.metadata === "object" && incomplete.metadata
        ? (incomplete.metadata as Record<string, unknown>)
        : {};
    if (!meta.incomplete) {
      throw new ValidationError("Message is not incomplete");
    }

    const messages = await messageRepository.listByConversation(
      conversationId,
      100
    );
    const history = messages.filter((m) => m.id !== messageId);

    return { agent, incomplete, history };
  },

  async finalizeContinuedMessage(
    messageId: string,
    conversationId: string,
    content: string,
    metrics?: { tokenCount?: number; latencyMs?: number }
  ) {
    const { prisma } = await import("@/lib/db/prisma");
    await prisma.message.update({
      where: { id: messageId },
      data: {
        content,
        metadata: { incomplete: false },
        tokenCount: metrics?.tokenCount,
        latencyMs: metrics?.latencyMs,
      },
    });
    await conversationRepository.touch(conversationId);
    return messageRepository.findById(messageId, conversationId);
  },

  async createUserMessage(
    agentId: string,
    conversationId: string,
    userId: string,
    input: SendMessageInput
  ) {
    await requireAgent(agentId, userId);
    const conversation = await conversationRepository.findByIdForAgent(
      conversationId,
      agentId,
      userId
    );
    if (!conversation) throw new NotFoundError("Conversation");

    const userMessage = await messageRepository.create({
      conversationId,
      role: "USER",
      content: input.content,
    });

    if (
      conversation.messages.length === 0 &&
      conversation.title === "New conversation"
    ) {
      await conversationRepository.updateTitle(
        conversationId,
        generateTitle(input.content)
      );
    }

    await logActivity({
      userId,
      agentId,
      action: ActivityActions.MESSAGE_CREATED,
      resource: "message",
      resourceId: userMessage.id,
      metadata: { role: "USER", conversationId },
    });

    return { userMessage };
  },

  async getStreamContext(
    agentId: string,
    conversationId: string,
    userId: string
  ) {
    const agent = await requireAgent(agentId, userId);
    const conversation = await conversationRepository.findByIdForAgent(
      conversationId,
      agentId,
      userId
    );
    if (!conversation) throw new NotFoundError("Conversation");

    const messages = await messageRepository.listByConversation(
      conversationId,
      100
    );

    return { agent, messages };
  },

  async removeLastAssistant(
    agentId: string,
    conversationId: string,
    userId: string
  ) {
    await requireAgent(agentId, userId);
    const conversation = await conversationRepository.findByIdForAgent(
      conversationId,
      agentId,
      userId
    );
    if (!conversation) throw new NotFoundError("Conversation");

    const lastAssistant = await messageRepository.findLastByRole(
      conversationId,
      "ASSISTANT"
    );
    if (!lastAssistant) throw new NotFoundError("Assistant message");

    await messageRepository.deleteById(lastAssistant.id);
  },

  async regenerateResponse(
    agentId: string,
    conversationId: string,
    userId: string
  ) {
    await this.removeLastAssistant(agentId, conversationId, userId);
    const lastUser = await messageRepository.findLastByRole(
      conversationId,
      "USER"
    );
    if (!lastUser) throw new NotFoundError("User message");
    return { userMessage: lastUser };
  },
};
