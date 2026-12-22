-- CreateIndex
CREATE INDEX "AuditLog_userId_createdAt_idx" ON "AuditLog"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_itemId_idx" ON "AuditLog"("itemId");

-- CreateIndex
CREATE INDEX "FileAsset_itemId_idx" ON "FileAsset"("itemId");

-- CreateIndex
CREATE INDEX "Item_topicId_idx" ON "Item"("topicId");

-- CreateIndex
CREATE INDEX "Item_createdById_idx" ON "Item"("createdById");

-- CreateIndex
CREATE INDEX "Item_status_createdAt_idx" ON "Item"("status", "createdAt");

-- CreateIndex
CREATE INDEX "Media_itemId_idx" ON "Media"("itemId");

-- CreateIndex
CREATE INDEX "Summary_itemId_idx" ON "Summary"("itemId");

-- CreateIndex
CREATE INDEX "SummaryPoint_summaryId_idx" ON "SummaryPoint"("summaryId");
