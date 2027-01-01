const prisma = require("../../utils/prisma");
const asyncHandler = require("../../utils/asyncHandler");
const { success, error } = require("../../utils/apiResponse");
const { sendEmail } = require("../../services/mailService");
const orderConfirmedTemplate = require("../../templates/orderConfirmedTemplate");
const orderShippedTemplate = require("../../templates/orderShippedTemplate");
const orderDeliveredTemplate = require("../../templates/orderDeliveredTemplate");
const orderDeliveryPriceTemplate = require("../../templates/orderDeliveryPriceTemplate");
const orderCancellationTemplate = require("../../templates/orderCancellationTemplate");
const { deliveryPriceUrl } = require("../../utils/deliveryPriceToken");
const { cancelOrderAndRestock } = require("../../services/orderService");

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

const orderInclude = {
  user: { select: { id: true, firstName: true, lastName: true, email: true, phone: true } },
  shippingAddress: true,
  billingAddress: true,
  pickupPoint: true,
  items: { include: { product: { include: { images: true } } } },
};

// Whitelist of legal status transitions an admin can perform.
// Anything not listed is rejected (e.g. SHIPPED -> CONFIRMED is impossible).
const ALLOWED_TRANSITIONS = {
  confirm: { from: "PENDING", to: "CONFIRMED" },
  process: { from: "CONFIRMED", to: "PROCESSING" },
  ship: { from: "PROCESSING", to: "SHIPPED" },
  deliver: { from: "SHIPPED", to: "DELIVERED" },
};

// An admin can cancel until the parcel has left.
const ADMIN_CANCELLABLE_STATUSES = ["PENDING", "CONFIRMED", "PROCESSING"];

const sendStatusEmail = (action, order) => {
  if (!order.user?.email) return;

  const templates = {
    confirm: {
      subject: `Votre commande ${order.orderNumber} a été validée`,
      render: orderConfirmedTemplate,
    },
    ship: {
      subject: `Votre commande ${order.orderNumber} a été expédiée`,
      render: orderShippedTemplate,
    },
    deliver: {
      subject: `Votre commande ${order.orderNumber} a été livrée`,
      render: orderDeliveredTemplate,
    },
  };

  const tpl = templates[action];
  if (!tpl) return;

  sendEmail({
    to: order.user.email,
    subject: tpl.subject,
    html: tpl.render({ user: order.user, order }),
  }).catch((e) => console.error(`Order ${action} email failed:`, e));
};

const transitionOrder = (action) =>
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const transition = ALLOWED_TRANSITIONS[action];

    const order = await prisma.order.findUnique({ where: { id } });
    if (!order) return error(res, 404, "Order not found");

    if (order.status !== transition.from) {
      return error(
        res,
        400,
        `Cannot ${action} order at status ${order.status} (expected ${transition.from})`,
      );
    }

    // deliveryPriceStatus is null when there is no price to agree on
    // (customer-organized delivery, orders older than this workflow).
    if (
      action === "confirm" &&
      order.deliveryPriceStatus &&
      order.deliveryPriceStatus !== "CONFIRMED"
    ) {
      return error(
        res,
        400,
        "Le prix de livraison doit être accepté par le client avant de confirmer la commande",
      );
    }

    const updateData = { status: transition.to };
    if (transition.to === "SHIPPED") updateData.shippedAt = new Date();
    if (transition.to === "DELIVERED") updateData.deliveredAt = new Date();

    // Filter on the state we just checked: the customer may have cancelled meanwhile
    const { count } = await prisma.order.updateMany({
      where: {
        id,
        status: transition.from,
        deliveryPriceStatus: order.deliveryPriceStatus,
      },
      data: updateData,
    });
    if (count === 0) {
      return error(res, 409, "La commande vient d'être modifiée, actualisez la page");
    }
    const updated = await prisma.order.findUnique({ where: { id }, include: orderInclude });

    sendStatusEmail(action, updated);

    return success(res, 200, `Order ${transition.to.toLowerCase()} successfully`, updated);
  });

// Guests have no user record: use the contact details left at checkout.
const getRecipient = (order) =>
  order.user || { email: order.guestEmail, firstName: order.guestFirstName };

// Set (or change) the delivery price of a pending platform delivery.
// Always goes back to PROPOSED: a new price needs a new agreement.
const setDeliveryPrice = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { price } = req.body;

  const order = await prisma.order.findUnique({ where: { id } });
  if (!order) return error(res, 404, "Order not found");
  if (order.deliveryMethod !== "HOME_DELIVERY") {
    return error(res, 400, "La livraison de cette commande est organisée par le client");
  }

  // Filter on status so an order cancelled/confirmed meanwhile is never changed
  const { count } = await prisma.order.updateMany({
    where: { id, status: "PENDING" },
    data: {
      shippingCost: price,
      totalAmount: Number(order.subtotal) + Number(order.taxAmount) + price,
      deliveryPriceStatus: "PROPOSED",
    },
  });
  if (count === 0) {
    return error(res, 400, "Le prix de livraison ne peut être modifié que sur une commande en attente");
  }

  const updated = await prisma.order.findUnique({ where: { id }, include: orderInclude });

  const recipient = getRecipient(updated);
  if (recipient.email) {
    sendEmail({
      to: recipient.email,
      subject: `Prix de livraison de votre commande ${updated.orderNumber}`,
      html: orderDeliveryPriceTemplate({
        user: recipient,
        order: updated,
        answerUrl: deliveryPriceUrl(updated),
      }),
    }).catch((e) => console.error("Delivery price email failed:", e));
  }

  return success(res, 200, "Delivery price sent to the customer", updated);
});

// The admin records an agreement given outside the site (phone, WhatsApp...).
const confirmDeliveryPrice = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const { count } = await prisma.order.updateMany({
    where: { id, status: "PENDING", deliveryPriceStatus: "PROPOSED" },
    data: { deliveryPriceStatus: "CONFIRMED" },
  });
  if (count === 0) {
    return error(res, 400, "Aucun prix de livraison en attente d'accord pour cette commande");
  }

  const updated = await prisma.order.findUnique({ where: { id }, include: orderInclude });
  return success(res, 200, "Delivery price confirmed", updated);
});

const cancel = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const order = await prisma.order.findUnique({ where: { id }, select: { id: true } });
  if (!order) return error(res, 404, "Order not found");
  if (!(await cancelOrderAndRestock(id, ADMIN_CANCELLABLE_STATUSES))) {
    return error(res, 400, "Cette commande ne peut plus être annulée");
  }

  const cancelled = await prisma.order.findUnique({ where: { id }, include: orderInclude });

  const recipient = getRecipient(cancelled);
  if (recipient.email) {
    sendEmail({
      to: recipient.email,
      subject: `Annulation de votre commande ${cancelled.orderNumber}`,
      html: orderCancellationTemplate({ user: recipient, order: cancelled, byAdmin: true }),
    }).catch((e) => console.error("Order cancellation email failed:", e));
  }

  return success(res, 200, "Order cancelled successfully", cancelled);
});

const list = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page) || DEFAULT_PAGE);
  const limit = Math.min(MAX_LIMIT, Math.max(1, parseInt(req.query.limit) || DEFAULT_LIMIT));
  const skip = (page - 1) * limit;

  const where = {};
  if (req.query.status) where.status = req.query.status;

  const [records, total] = await Promise.all([
    prisma.order.findMany({
      where,
      skip,
      take: limit,
      include: orderInclude,
      orderBy: { createdAt: "desc" },
    }),
    prisma.order.count({ where }),
  ]);

  return success(res, 200, "Orders list", {
    data: records,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
});

const getOne = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const order = await prisma.order.findUnique({
    where: { id },
    include: orderInclude,
  });
  if (!order) return error(res, 404, "Order not found");
  return success(res, 200, "Order retrieved successfully", order);
});

module.exports = {
  list,
  getOne,
  setDeliveryPrice,
  confirmDeliveryPrice,
  cancel,
  confirm: transitionOrder("confirm"),
  process: transitionOrder("process"),
  ship: transitionOrder("ship"),
  deliver: transitionOrder("deliver"),
};
