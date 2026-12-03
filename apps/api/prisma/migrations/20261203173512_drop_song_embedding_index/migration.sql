-- Prisma cannot describe hnsw indexes, so every later migration would drop it anyway.
-- Without it Postgres compares against every song: exact, and fast enough for thousands of songs
-- DropIndex
DROP INDEX "songs_embedding_idx";
