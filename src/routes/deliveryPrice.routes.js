const express = require("express");
const orderController = require("../controllers/order.controller");
const validateMiddleware = require("../middlewares/validate.middleware");
const { deliveryPriceDecisionSchema } = require("../validators/order.validator");

const router = express.Router();

// Public: the signed token received by email is the authorization.
// VIEW_PROPOSED_PRICE:
router.get("/:token", orderController.getDeliveryPriceByLink);

// ACCEPT_OR_REFUSE:
router.post(
  "/:token",
  validateMiddleware(deliveryPriceDecisionSchema),
  orderController.answerDeliveryPriceByLink,
);

module.exports = router;
