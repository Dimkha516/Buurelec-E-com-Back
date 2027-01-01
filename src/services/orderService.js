const prisma = require("../utils/prisma");

const DECISION_STATUS = { accept: "CONFIRMED", refuse: "REFUSED" };

// Cancel an order and put its items back in stock, atomically.
// Returns false when the order is no longer in one of `allowedStatuses`, so two
// simultaneous cancellations can never restore the stock twice.
const cancelOrderAndRestock = (id, allowedStatuses) =>
  prisma.$transaction(async (tx) => {
    const { count } = await tx.order.updateMany({
      where: { id, status: { in: allowedStatuses } },
      data: { status: "CANCELLED", cancelledAt: new Date() },
    });
    if (count === 0) return false;

    await tx.order.updateMany({
      where: { id, paymentStatus: "PAID" },
      data: { paymentStatus: "REFUNDED" },
    });

    const items = await tx.orderItem.findMany({ where: { orderId: id } });
    for (const item of items) {
      await tx.product.update({
        where: { id: item.productId },
        data: { stock: { increment: item.quantity } },
      });
    }
    return true;
  });

// Record the customer's answer. `price` is the one they saw: if an admin changed
// it meanwhile, nothing matches and the answer is rejected (returns false).
const answerDeliveryPrice = async (id, price, decision) => {
  const { count } = await prisma.order.updateMany({
    where: {
      id,
      status: "PENDING",
      deliveryPriceStatus: "PROPOSED",
      shippingCost: price,
    },
    data: { deliveryPriceStatus: DECISION_STATUS[decision] },
  });
  return count > 0;
};

module.exports = { cancelOrderAndRestock, answerDeliveryPrice };
