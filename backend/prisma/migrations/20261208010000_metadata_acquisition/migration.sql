BEGIN;
-- AlterTable
ALTER TABLE "GameMedia" ADD COLUMN     "displayAllowed" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "MetadataRun" (
    "id" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "scope" JSONB NOT NULL,
    "cursor" INTEGER NOT NULL DEFAULT 0,
    "requests" INTEGER NOT NULL DEFAULT 0,
    "state" TEXT NOT NULL DEFAULT 'RUNNING',
    "failure" TEXT,
    "leaseToken" TEXT,
    "leaseUntil" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MetadataRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MetadataCandidate" (
    "runId" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "payload" JSONB,
    "contentHash" TEXT,
    "reference" TEXT NOT NULL,
    "observedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "state" TEXT NOT NULL,
    "reason" TEXT,
    "gameId" TEXT,

    CONSTRAINT "MetadataCandidate_pkey" PRIMARY KEY ("runId","externalId")
);

-- CreateTable
CREATE TABLE "MetadataQuota" (
    "source" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "used" INTEGER NOT NULL,
    "blockedUntil" TIMESTAMP(3),

    CONSTRAINT "MetadataQuota_pkey" PRIMARY KEY ("source","period")
);

-- CreateTable
CREATE TABLE "MetadataObservation" (
    "source" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "contentHash" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "fields" JSONB NOT NULL,
    "observedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MetadataObservation_pkey" PRIMARY KEY ("source","externalId")
);

-- CreateIndex
CREATE INDEX "MetadataCandidate_runId_state_idx" ON "MetadataCandidate"("runId", "state");

-- AddForeignKey
ALTER TABLE "MetadataCandidate" ADD CONSTRAINT "MetadataCandidate_runId_fkey" FOREIGN KEY ("runId") REFERENCES "MetadataRun"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "MetadataRun" ADD CHECK (cursor BETWEEN 0 AND 20 AND requests >= 0);
ALTER TABLE "MetadataCandidate" ADD CHECK (length("externalId") BETWEEN 1 AND 32);
ALTER TABLE "MetadataQuota" ADD CHECK (used > 0);
ALTER TABLE "GameMedia" ADD CHECK (NOT "displayAllowed" OR (verified AND attribution IS NOT NULL));
COMMIT;
