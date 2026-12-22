CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX "Item_title_trgm_idx" ON "Item" USING GIN (title gin_trgm_ops);
CREATE INDEX "Item_agency_trgm_idx" ON "Item" USING GIN (agency gin_trgm_ops);
