-- pgvector: the vector type, distance operators and the hnsw index
CREATE EXTENSION IF NOT EXISTS vector;

-- AlterTable
ALTER TABLE "songs" ADD COLUMN     "embedding" vector(384);

-- Keeps nearest-song search fast as songs grow. Written by hand: Prisma can't describe hnsw indexes
CREATE INDEX "songs_embedding_idx" ON "songs" USING hnsw ("embedding" vector_cosine_ops);
