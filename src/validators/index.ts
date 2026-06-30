export { loginSchema, registerSchema, authActionSchema } from "./auth.validator";
export type { LoginInput, RegisterInput } from "./auth.validator";

export {
  createAgentSchema,
  updateAgentSchema,
  listAgentsSchema,
} from "./agent.validator";
export type {
  CreateAgentInput,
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
} from "./memory.validator";
export type {
  CreateMemoryInput,
  UpdateMemoryInput,
  ListMemoriesInput,
} from "./memory.validator";

// Backward compatibility aliases
export { createAgentSchema as agentSchema } from "./agent.validator";
export { chatMessageSchema } from "./conversation.validator";
export { createMemorySchema as memorySchema } from "./memory.validator";
export { loginSchema, registerSchema } from "./auth.validator";
