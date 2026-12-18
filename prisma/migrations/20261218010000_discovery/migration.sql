CREATE TABLE "DiscoverySearch" (
  "id" UUID NOT NULL,
  "workspaceId" UUID NOT NULL,
  "queryKey" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "payload" JSONB NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "DiscoverySearch_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "DiscoverySearch_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "DiscoverySearch_workspaceId_queryKey_expiresAt_idx" ON "DiscoverySearch"("workspaceId", "queryKey", "expiresAt");
CREATE INDEX "DiscoverySearch_workspaceId_createdAt_idx" ON "DiscoverySearch"("workspaceId", "createdAt");
