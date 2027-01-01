-- CreateEnum
CREATE TYPE "DeliveryPriceStatus" AS ENUM ('TO_DEFINE', 'PROPOSED', 'CONFIRMED');

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "delivery_price_status" "DeliveryPriceStatus";
