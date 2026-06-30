import { NotFoundError } from "@/lib/errors";
import { logActivity, ActivityActions } from "@/lib/logging/activity";
import { getPaginationMeta } from "@/lib/api/validation";
import { agentRepository } from "@/repositories/agent.repository";
import type {
  CreateAgentInput,
  UpdateAgentInput,
  ListAgentsInput,
} from "@/validators/agent.validator";

async function requireAgent(agentId: string, userId: string) {
  const agent = await agentRepository.findById(agentId, userId);
  if (!agent) throw new NotFoundError("Agent");
  return agent;
}

export const agentService = {
  async list(userId: string, input: ListAgentsInput) {
    const [agents, total] = await agentRepository.list(userId, input);
    return {
      agents,
      pagination: getPaginationMeta(total, input.page, input.limit),
    };
  },

  async getById(agentId: string, userId: string) {
    return requireAgent(agentId, userId);
  },

  async create(userId: string, input: CreateAgentInput) {
    const agent = await agentRepository.create({
      ...input,
      description: input.description ?? "",
      goal: input.goal ?? "",
      systemPrompt: input.systemPrompt ?? "",
      personality: input.personality ?? "",
      user: { connect: { id: userId } },
    });

    await logActivity({
      userId,
      agentId: agent.id,
      action: ActivityActions.AGENT_CREATED,
      resource: "agent",
      resourceId: agent.id,
      metadata: { name: agent.name },
    });

    return agent;
  },

  async update(agentId: string, userId: string, input: UpdateAgentInput) {
    await requireAgent(agentId, userId);
    const result = await agentRepository.update(agentId, userId, input);
    if (result.count === 0) throw new NotFoundError("Agent");

    await logActivity({
      userId,
      agentId,
      action: ActivityActions.AGENT_UPDATED,
      resource: "agent",
      resourceId: agentId,
    });

    return agentRepository.findById(agentId, userId);
  },

  async softDelete(agentId: string, userId: string) {
    await requireAgent(agentId, userId);
    await agentRepository.softDelete(agentId, userId);

    await logActivity({
      userId,
      agentId,
      action: ActivityActions.AGENT_DELETED,
      resource: "agent",
      resourceId: agentId,
    });
  },

  async archive(agentId: string, userId: string) {
    await requireAgent(agentId, userId);
    await agentRepository.archive(agentId, userId);

    await logActivity({
      userId,
      agentId,
      action: ActivityActions.AGENT_ARCHIVED,
      resource: "agent",
      resourceId: agentId,
    });

    return agentRepository.findById(agentId, userId);
  },

  async duplicate(agentId: string, userId: string) {
    const source = await requireAgent(agentId, userId);

    const agent = await agentRepository.create({
      name: `${source.name} (copy)`,
      description: source.description,
      goal: source.goal,
      systemPrompt: source.systemPrompt,
      personality: source.personality,
      temperature: source.temperature,
      model: source.model,
      color: source.color,
      icon: source.icon,
      user: { connect: { id: userId } },
    });

    await logActivity({
      userId,
      agentId: agent.id,
      action: ActivityActions.AGENT_DUPLICATED,
      resource: "agent",
      resourceId: agent.id,
      metadata: { sourceAgentId: agentId },
    });

    return agent;
  },
};
