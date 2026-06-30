import { activityLogRepository } from "@/repositories/activity-log.repository";
import { logger } from "@/lib/logging/logger";

export const ActivityActions = {
  USER_REGISTERED: "user.registered",
  USER_LOGIN: "user.login",
  USER_LOGOUT: "user.logout",
  AGENT_CREATED: "agent.created",
  AGENT_UPDATED: "agent.updated",
  AGENT_DELETED: "agent.deleted",
  AGENT_ARCHIVED: "agent.archived",
  AGENT_DUPLICATED: "agent.duplicated",
  CONVERSATION_STARTED: "conversation.started",
  CONVERSATION_UPDATED: "conversation.updated",
  MESSAGE_CREATED: "message.created",
  MEMORY_STORED: "memory.stored",
  MEMORY_UPDATED: "memory.updated",
  MEMORY_DELETED: "memory.deleted",
  MEMORY_PINNED: "memory.pinned",
  KNOWLEDGE_UPLOADED: "knowledge.uploaded",
  KNOWLEDGE_DELETED: "knowledge.deleted",
  KNOWLEDGE_INDEXED: "knowledge.indexed",
  TOOL_EXECUTED: "tool.executed",
  SETTINGS_UPDATED: "settings.updated",
} as const;

export type ActivityAction = (typeof ActivityActions)[keyof typeof ActivityActions];

export interface LogActivityInput {
  userId: string;
  action: ActivityAction;
  agentId?: string;
  resource?: string;
  resourceId?: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
}

export async function logActivity(input: LogActivityInput): Promise<void> {
  try {
    await activityLogRepository.create(input);
    logger.info("Activity logged", {
      action: input.action,
      userId: input.userId,
      resourceId: input.resourceId,
    });
  } catch (error) {
    logger.error("Failed to write activity log", { error, action: input.action });
  }
}
