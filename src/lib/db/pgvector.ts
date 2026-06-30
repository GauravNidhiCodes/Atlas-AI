import { prisma } from "@/lib/db/prisma";
import { logger } from "@/lib/logging/logger";

let initialized = false;

export async function ensurePgVectorExtension(): Promise<void> {
  if (initialized) return;
  try {
    await prisma.$executeRawUnsafe(`CREATE EXTENSION IF NOT EXISTS vector`);
    initialized = true;
  } catch (error) {
    logger.warn("Could not enable pgvector extension", { error });
  }
}
