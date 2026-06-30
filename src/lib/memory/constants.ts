export const MEMORY_RETRIEVAL_TOP_K = 6;
export const MEMORY_PINNED_LIMIT = 10;

export const MEMORY_SIMILARITY_MERGE_THRESHOLD = 0.88;
export const MEMORY_SIMILARITY_DEDUP_THRESHOLD = 0.95;

export const MEMORY_HYBRID_VECTOR_WEIGHT = 0.7;
export const MEMORY_HYBRID_KEYWORD_WEIGHT = 0.3;

export const MEMORY_CATEGORIES = [
  "PREFERENCE",
  "PERSONAL",
  "PROJECT",
  "TECHNICAL",
  "GOAL",
  "MISC",
] as const;

export type MemoryCategory = (typeof MEMORY_CATEGORIES)[number];

export const MEMORY_CATEGORY_LABELS: Record<MemoryCategory, string> = {
  PREFERENCE: "Preference",
  PERSONAL: "Personal",
  PROJECT: "Project",
  TECHNICAL: "Technical",
  GOAL: "Goal",
  MISC: "Misc",
};
