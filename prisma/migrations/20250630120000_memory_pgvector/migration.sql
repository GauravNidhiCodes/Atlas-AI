-- Long-term memory: categories, pgvector embeddings, access tracking

CREATE TYPE "MemoryCategory" AS ENUM (
  'PREFERENCE',
  'PERSONAL',
  'PROJECT',
  'TECHNICAL',
  'GOAL',
  'MISC'
);

ALTER TABLE "memories" ADD COLUMN IF NOT EXISTS "category" "MemoryCategory" NOT NULL DEFAULT 'MISC';
ALTER TABLE "memories" ADD COLUMN IF NOT EXISTS "access_count" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "memories" ADD COLUMN IF NOT EXISTS "last_accessed_at" TIMESTAMP(3);

-- Drop legacy columns if present
ALTER TABLE "memories" DROP COLUMN IF EXISTS "type";
ALTER TABLE "memories" DROP COLUMN IF EXISTS "summary";
ALTER TABLE "memories" DROP COLUMN IF EXISTS "tags";
ALTER TABLE "memories" DROP COLUMN IF EXISTS "embedding";

ALTER TABLE "memories" ADD COLUMN "embedding" vector(1536);

DROP TYPE IF EXISTS "MemoryType";

CREATE INDEX IF NOT EXISTS "memories_category_idx" ON "memories"("category");
CREATE INDEX IF NOT EXISTS "memories_last_accessed_at_idx" ON "memories"("last_accessed_at");
CREATE INDEX IF NOT EXISTS "memories_agent_id_user_id_idx" ON "memories"("agent_id", "user_id");
