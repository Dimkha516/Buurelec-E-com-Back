const express = require("express");
const addressController = require("../controllers/address.controller");
const validateMiddleware = require("../middlewares/validate.middleware");
const {
  createAddressSchema,
  updateAddressSchema,
} = require("../validators/address.validator");
const checkExist = require("../utils/checkExist");
const { authenticate, requireAdmin, setOwner } = require("../middlewares/auth.middleware");
const router = express.Router();

// Customers can only create their own addresses; the rest is admin-only
router.use(requireAdmin({ except: ["POST"] }));

// GET_ALL:
router.get("/", addressController.getAll);

// POST:
router.post(
  "/",
  authenticate,
  validateMiddleware(createAddressSchema),
  setOwner,
  checkExist({ model: "user", field: "userId" }),
  addressController.create,
);

// GET_BY_ID:
router.get("/:id", addressController.getOne);

// UPDATE:
router.put(
  "/:id",
  validateMiddleware(updateAddressSchema),
  addressController.update,
);

// DELETE:
router.delete("/:id", addressController.delete);

module.exports = router;
