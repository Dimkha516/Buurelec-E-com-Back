const jwt = require("jsonwebtoken");

// Signed link that lets a customer (guests included) answer a delivery price
// from their email. The secret differs from the access-token one on purpose, so
// this token can never be used to authenticate against the API.
const getSecret = () => `${process.env.JWT_SECRET}:delivery-price`;

const signDeliveryPriceToken = (order) =>
  jwt.sign(
    { orderId: order.id, price: Number(order.shippingCost) },
    getSecret(),
    { expiresIn: "30d" },
  );

// Returns { orderId, price } or null when the link is invalid or expired.
const verifyDeliveryPriceToken = (token) => {
  try {
    const { orderId, price } = jwt.verify(token, getSecret());
    return { orderId, price };
  } catch (_) {
    return null;
  }
};

const deliveryPriceUrl = (order) =>
  `${(process.env.FRONTEND_URL || "").replace(/\/+$/, "")}/delivery-price/${signDeliveryPriceToken(order)}`;

module.exports = { verifyDeliveryPriceToken, deliveryPriceUrl };
