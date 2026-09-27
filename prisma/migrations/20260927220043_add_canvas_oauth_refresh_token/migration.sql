-- AlterTable
ALTER TABLE "CanvasConnection" ADD COLUMN "encryptedRefreshToken" TEXT;
ALTER TABLE "CanvasConnection" ADD COLUMN "tokenExpiresAt" DATETIME;
