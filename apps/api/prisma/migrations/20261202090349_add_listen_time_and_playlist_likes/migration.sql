-- AlterTable
ALTER TABLE "playlists" ADD COLUMN     "listenSeconds" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "songs" ADD COLUMN     "listenSeconds" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "playlist_likes" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "playlistId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "playlist_likes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "playlist_likes_playlistId_idx" ON "playlist_likes"("playlistId");

-- CreateIndex
CREATE UNIQUE INDEX "playlist_likes_userId_playlistId_key" ON "playlist_likes"("userId", "playlistId");

-- AddForeignKey
ALTER TABLE "playlist_likes" ADD CONSTRAINT "playlist_likes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "playlist_likes" ADD CONSTRAINT "playlist_likes_playlistId_fkey" FOREIGN KEY ("playlistId") REFERENCES "playlists"("id") ON DELETE CASCADE ON UPDATE CASCADE;
