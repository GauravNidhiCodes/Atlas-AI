export { loginSchema, registerSchema, authActionSchema } from "./auth.validator";
export type { LoginInput, RegisterInput } from "./auth.validator";

export {
  createAgentSchema,
  updateAgentSchema,
  listAgentsSchema,
  createAgentSchema as agentSchema,
} from "./agent.validator";
export type {
  CreateAgentInput,
  CreateAgentInput as AgentInput,
  UpdateAgentInput,
  ListAgentsInput,
} from "./agent.validator";

export {
  createConversationSchema,
  listConversationsSchema,
  chatMessageSchema,
} from "./conversation.validator";
export type {
  CreateConversationInput,
  ListConversationsInput,
  ChatMessageInput,
} from "./conversation.validator";

export {
  createMemorySchema,
  updateMemorySchema,
  listMemoriesSchema,
  createMemorySchema as memorySchema,
} from "./memory.validator";
export type {
  CreateMemoryInput,
  UpdateMemoryInput,
  ListMemoriesInput,
} from "./memory.validator";
