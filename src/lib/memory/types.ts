import type { MemoryCategory } from "./constants";

export interface MemorySearchResult {
  id: string;
  content: string;
  category: MemoryCategory;
  importance: number;
  isPinned: boolean;
  accessCount: number;
  vectorScore: number;
  keywordScore: number;
  combinedScore: number;
  lastAccessedAt: Date | null;
  createdAt: Date;
}

export interface MemoryContextItem {
  id: string;
  content: string;
  category: MemoryCategory;
  importance: number;
  isPinned: boolean;
  score: number;
}

export interface MemoryRetrievalResult {
  memories: MemoryContextItem[];
  contextBlock: string;
}

export interface ExtractedMemoryFact {
  content: string;
  category: MemoryCategory;
  importance: number;
}

export interface MemoryStats {
  total: number;
  pinned: number;
  byCategory: Record<MemoryCategory, number>;
}
