const express = require("express");
const orderController = require("../../controllers/admin/order.controller");
const { authenticate, authorize } = require("../../middlewares/auth.middleware");
const validateMiddleware = require("../../middlewares/validate.middleware");
const { deliveryPriceSchema } = require("../../validators/order.validator");

const router = express.Router();

router.use(authenticate, authorize("ADMIN"));

// LIST_ORDERS:
router.get("/", orderController.list);

// GET_ORDER_BY_ID:
router.get("/:id", orderController.getOne);

// SET_DELIVERY_PRICE (platform delivery, PENDING only) + email customer:
router.put(
  "/:id/delivery-price",
  validateMiddleware(deliveryPriceSchema),
  orderController.setDeliveryPrice,
);

// CUSTOMER_AGREED_TO_DELIVERY_PRICE:
router.post("/:id/delivery-price/confirm", orderController.confirmDeliveryPrice);

// VALIDATE (PENDING -> CONFIRMED) + email customer:
router.post("/:id/confirm", orderController.confirm);

// CONFIRMED -> PROCESSING:
router.post("/:id/process", orderController.process);

// PROCESSING -> SHIPPED (sets shippedAt) + email customer:
router.post("/:id/ship", orderController.ship);

// SHIPPED -> DELIVERED (sets deliveredAt) + email customer:
router.post("/:id/deliver", orderController.deliver);

// CANCEL (before shipping): restores stock + email customer:
router.post("/:id/cancel", orderController.cancel);

module.exports = router;
