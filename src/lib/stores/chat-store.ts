import { create } from "zustand";
import type { AgentLoopStep } from "@/lib/ai/agent-loop";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  createdAt: Date;
  isStreaming?: boolean;
}

interface ChatState {
  messages: ChatMessage[];
  steps: AgentLoopStep[];
  isLoading: boolean;
  conversationId: string | null;
  streamingContent: string;

  addMessage: (message: Omit<ChatMessage, "id" | "createdAt">) => void;
  setMessages: (messages: ChatMessage[]) => void;
  appendStreamingContent: (chunk: string) => void;
  finalizeStreaming: () => void;
  setSteps: (steps: AgentLoopStep[]) => void;
  addStep: (step: AgentLoopStep) => void;
  updateStep: (id: string, updates: Partial<AgentLoopStep>) => void;
  setLoading: (loading: boolean) => void;
  setConversationId: (id: string) => void;
  reset: () => void;
}

export const useChatStore = create<ChatState>((set, get) => ({
  messages: [],
  steps: [],
  isLoading: false,
  conversationId: null,
  streamingContent: "",

  addMessage: (message) =>
    set((state) => ({
      messages: [
        ...state.messages,
        {
          ...message,
          id: crypto.randomUUID(),
          createdAt: new Date(),
        },
      ],
    })),

  setMessages: (messages) => set({ messages }),

  appendStreamingContent: (chunk) =>
    set((state) => ({ streamingContent: state.streamingContent + chunk })),

  finalizeStreaming: () => {
    const { streamingContent, messages } = get();
    if (streamingContent) {
      set({
        messages: [
          ...messages,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            content: streamingContent,
            createdAt: new Date(),
          },
        ],
        streamingContent: "",
      });
    }
  },

  setSteps: (steps) => set({ steps }),
  addStep: (step) => set((state) => ({ steps: [...state.steps, step] })),
  updateStep: (id, updates) =>
    set((state) => ({
      steps: state.steps.map((s) => (s.id === id ? { ...s, ...updates } : s)),
    })),

  setLoading: (isLoading) => set({ isLoading }),
  setConversationId: (conversationId) => set({ conversationId }),
  reset: () =>
    set({
      messages: [],
      steps: [],
      isLoading: false,
      conversationId: null,
      streamingContent: "",
    }),
}));
