const express = require("express");
const productController = require("../controllers/product.controller");
const validateMiddleware = require("../middlewares/validate.middleware");
const {
  createProductSchema,
  updateProductSchema,
} = require("../validators/product.validator");
const checkUnique = require("../utils/checkUnique");
const checkExistMultiple = require("../utils/checkExistMultiple");
const { requireAdmin } = require("../middlewares/auth.middleware");
const router = express.Router();

// Public reads, admin-only writes
router.use(requireAdmin({ except: ["GET", "HEAD"] }));

// GET_ALL:
router.get("/", productController.getAll);

// POST:
router.post(
  "/",
  validateMiddleware(createProductSchema),
  checkUnique("product", ["slug", "sku"]),
  checkExistMultiple([
    { model: "category", field: "categoryId" },
    { model: "brand", field: "brandId" },
  ]),
  productController.create,
);

// GET_BY_ID:
router.get("/:id", productController.getOne);

// UPDATE:
router.put(
  "/:id",
  validateMiddleware(updateProductSchema),
  productController.update,
);

// DELETE:
router.delete("/:id", productController.delete);

module.exports = router;
