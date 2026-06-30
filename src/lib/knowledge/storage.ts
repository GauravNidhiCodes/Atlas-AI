import { mkdir, writeFile, readFile, unlink, rm } from "fs/promises";
import path from "path";

const STORAGE_ROOT = path.join(process.cwd(), "storage", "knowledge");

export function getAgentStorageDir(agentId: string): string {
  return path.join(STORAGE_ROOT, agentId);
}

export function getDocumentFilePath(
  agentId: string,
  documentId: string,
  extension: string
): string {
  return path.join(getAgentStorageDir(agentId), `${documentId}${extension}`);
}

export async function ensureAgentStorage(agentId: string): Promise<void> {
  await mkdir(getAgentStorageDir(agentId), { recursive: true });
}

export async function saveUploadedFile(
  agentId: string,
  documentId: string,
  extension: string,
  buffer: Buffer
): Promise<string> {
  await ensureAgentStorage(agentId);
  const filePath = getDocumentFilePath(agentId, documentId, extension);
  await writeFile(filePath, buffer);
  return filePath;
}

export async function readStoredFile(filePath: string): Promise<Buffer> {
  return readFile(filePath);
}

export async function deleteStoredFile(filePath: string): Promise<void> {
  try {
    await unlink(filePath);
  } catch {
    // File may already be removed
  }
}

export async function deleteAgentStorage(agentId: string): Promise<void> {
  try {
    await rm(getAgentStorageDir(agentId), { recursive: true, force: true });
  } catch {
    // Directory may not exist
  }
}

export function getExtension(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  return ext || ".txt";
}
