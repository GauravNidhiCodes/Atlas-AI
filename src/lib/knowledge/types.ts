export interface ExtractedDocument {
  text: string;
  metadata?: Record<string, unknown>;
}

export interface TextChunk {
  content: string;
  index: number;
  tokenCount: number;
  metadata?: Record<string, unknown>;
}

export interface RetrievalCitation {
  documentId: string;
  documentName: string;
  chunkId: string;
  chunkIndex: number;
  excerpt: string;
  score: number;
}

export interface RetrievalResult {
  chunks: Array<{
    id: string;
    documentId: string;
    documentName: string;
    chunkIndex: number;
    content: string;
    score: number;
  }>;
  citations: RetrievalCitation[];
  contextBlock: string;
}

export type KnowledgeDocumentStatus =
  | "PENDING"
  | "PROCESSING"
  | "INDEXED"
  | "FAILED";
