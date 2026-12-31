-- CreateTable
CREATE TABLE "migrateDummy" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "userId" INTEGER NOT NULL,

    CONSTRAINT "migrateDummy_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "migrateDummy" ADD CONSTRAINT "migrateDummy_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
