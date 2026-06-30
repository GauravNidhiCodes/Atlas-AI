import { ensurePgVectorExtension } from "../src/lib/db/pgvector";

async function main() {
  await ensurePgVectorExtension();
  console.log("pgvector extension ready");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
