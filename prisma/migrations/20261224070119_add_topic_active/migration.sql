-- DropIndex
DROP INDEX "Item_agency_trgm_idx";

-- DropIndex
DROP INDEX "Item_title_trgm_idx";

-- AlterTable
ALTER TABLE "Topic" ADD COLUMN     "active" BOOLEAN NOT NULL DEFAULT true;
