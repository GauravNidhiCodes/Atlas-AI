import { nanoid } from "nanoid";
import { NotFoundError, ValidationError } from "@/lib/errors";
import { logActivity, ActivityActions } from "@/lib/logging/activity";
import { agentRepository } from "@/repositories/agent.repository";
import { knowledgeDocumentRepository } from "@/repositories/knowledge-document.repository";
import { knowledgeChunkRepository } from "@/repositories/knowledge-chunk.repository";
import {
  ALLOWED_EXTENSIONS,
  ALLOWED_MIME_TYPES,
  MAX_UPLOAD_BYTES,
} from "@/lib/knowledge/constants";
import {
  deleteStoredFile,
  getExtension,
  saveUploadedFile,
} from "@/lib/knowledge/storage";
import { indexingService } from "@/services/indexing.service";

async function requireAgent(agentId: string, userId: string) {
  const agent = await agentRepository.findById(agentId, userId);
  if (!agent) throw new NotFoundError("Agent");
  return agent;
}

export const knowledgeService = {
  async list(agentId: string, userId: string) {
    await requireAgent(agentId, userId);
    return knowledgeDocumentRepository.list(agentId);
  },

  async getById(agentId: string, documentId: string, userId: string) {
    await requireAgent(agentId, userId);
    const document = await knowledgeDocumentRepository.findById(
      documentId,
      agentId
    );
    if (!document) throw new NotFoundError("Knowledge document");
    return document;
  },

  async upload(
    agentId: string,
    userId: string,
    file: File
  ) {
    await requireAgent(agentId, userId);

    if (file.size > MAX_UPLOAD_BYTES) {
      throw new ValidationError(
        `File exceeds maximum size of ${MAX_UPLOAD_BYTES / 1024 / 1024}MB`
      );
    }

    const extension = getExtension(file.name);
    if (!ALLOWED_EXTENSIONS.has(extension)) {
      throw new ValidationError(
        "Unsupported file type. Allowed: PDF, DOCX, TXT, Markdown, CSV"
      );
    }

    const mimeType = file.type || "application/octet-stream";
    if (
      file.type &&
      !ALLOWED_MIME_TYPES.has(file.type) &&
      !mimeType.startsWith("text/")
    ) {
      throw new ValidationError("Unsupported MIME type");
    }

    const documentId = nanoid();
    const buffer = Buffer.from(await file.arrayBuffer());
    const filePath = await saveUploadedFile(
      agentId,
      documentId,
      extension,
      buffer
    );

    const document = await knowledgeDocumentRepository.create({
      id: documentId,
      name: file.name.replace(/\.[^.]+$/, ""),
      originalName: file.name,
      mimeType: mimeType === "application/octet-stream" ? guessMime(extension) : mimeType,
      sizeBytes: file.size,
      filePath,
      status: "PENDING",
      progress: 0,
      agent: { connect: { id: agentId } },
      user: { connect: { id: userId } },
    });

    await logActivity({
      userId,
      agentId,
      action: ActivityActions.KNOWLEDGE_UPLOADED,
      resource: "knowledge_file",
      resourceId: document.id,
      metadata: { filename: file.name, size: file.size },
    });

    indexingService.enqueue(document.id, agentId, userId);

    return document;
  },

  async delete(agentId: string, documentId: string, userId: string) {
    await requireAgent(agentId, userId);
    const document = await knowledgeDocumentRepository.findById(
      documentId,
      agentId
    );
    if (!document) throw new NotFoundError("Knowledge document");

    await knowledgeChunkRepository.deleteByDocument(documentId);
    await deleteStoredFile(document.filePath);
    await knowledgeDocumentRepository.delete(documentId, agentId);

    await logActivity({
      userId,
      agentId,
      action: ActivityActions.KNOWLEDGE_DELETED,
      resource: "knowledge_file",
      resourceId: documentId,
    });

    return { deleted: true };
  },

  async reindex(agentId: string, documentId: string, userId: string) {
    const document = await this.getById(agentId, documentId, userId);
    await knowledgeChunkRepository.deleteByDocument(documentId);
    await knowledgeDocumentRepository.updateStatus(documentId, {
      status: "PENDING",
      progress: 0,
      chunkCount: 0,
      errorMessage: null,
      indexedAt: null,
    });
    indexingService.enqueue(document.id, agentId, userId);
    return document;
  },
};

function guessMime(extension: string): string {
  switch (extension) {
    case ".pdf":
      return "application/pdf";
    case ".docx":
      return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    case ".csv":
      return "text/csv";
    case ".md":
    case ".markdown":
      return "text/markdown";
    default:
      return "text/plain";
  }
}
