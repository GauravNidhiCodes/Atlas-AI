import { create } from "zustand";

interface SidebarState {
  isCollapsed: boolean;
  isMobileOpen: boolean;
  toggleCollapsed: () => void;
  setMobileOpen: (open: boolean) => void;
}

export const useSidebarStore = create<SidebarState>((set) => ({
  isCollapsed: false,
  isMobileOpen: false,
  toggleCollapsed: () => set((s) => ({ isCollapsed: !s.isCollapsed })),
  setMobileOpen: (isMobileOpen) => set({ isMobileOpen }),
}));

interface PlaygroundMetrics {
  latencyMs: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  toolCalls: number;
  memoryRetrieved: number;
  executionTimeMs: number;
}

interface PlaygroundState {
  metrics: PlaygroundMetrics | null;
  isRunning: boolean;
  testPrompt: string;
  setMetrics: (metrics: PlaygroundMetrics) => void;
  setRunning: (running: boolean) => void;
  setTestPrompt: (prompt: string) => void;
  reset: () => void;
}

export const usePlaygroundStore = create<PlaygroundState>((set) => ({
  metrics: null,
  isRunning: false,
  testPrompt: "",
  setMetrics: (metrics) => set({ metrics }),
  setRunning: (isRunning) => set({ isRunning }),
  setTestPrompt: (testPrompt) => set({ testPrompt }),
  reset: () => set({ metrics: null, isRunning: false, testPrompt: "" }),
}));
