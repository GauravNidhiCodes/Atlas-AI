import { PrismaClient } from "@prisma/client";
import { generateEmbedding } from "../src/lib/knowledge/embeddings";
import { formatVectorForPg } from "../src/lib/knowledge/embeddings";

const prisma = new PrismaClient();

async function main() {
  const rows = await prisma.$queryRawUnsafe<Array<{ id: string; content: string }>>(
    `SELECT id, content FROM memories WHERE embedding IS NULL LIMIT 500`
  );

  console.log(`Reindexing ${rows.length} memories...`);

  for (const row of rows) {
    const embedding = await generateEmbedding(row.content);
    const vector = formatVectorForPg(embedding);
    await prisma.$executeRawUnsafe(
      `UPDATE memories SET embedding = $1::vector, updated_at = NOW() WHERE id = $2`,
      vector,
      row.id
    );
  }

  console.log(`Done. Reindexed ${rows.length} memories.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
