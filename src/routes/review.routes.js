const express = require("express");
const reviewController = require("../controllers/review.controller");
const validateMiddleware = require("../middlewares/validate.middleware");
const {
  createReviewSchema,
  updateReviewSchema,
} = require("../validators/review.validator");
const checkExistMultiple = require("../utils/checkExistMultiple");
const {
  authenticate,
  requireAdmin,
  setOwner,
  stripFields,
} = require("../middlewares/auth.middleware");
const router = express.Router();

// Public reads, logged-in users can post as themselves, the rest is admin-only
router.use(requireAdmin({ except: ["GET", "HEAD", "POST"] }));

// GET_ALL:
router.get("/", reviewController.getAll);

// POST:
router.post(
  "/",
  authenticate,
  validateMiddleware(createReviewSchema),
  setOwner,
  stripFields("isVisible"),
  checkExistMultiple([
    { model: "product", field: "productId" },
    { model: "user", field: "userId" },
  ]),
  reviewController.create,
);

// GET_BY_ID:
router.get("/:id", reviewController.getOne);

// UPDATE:
router.put(
  "/:id",
  validateMiddleware(updateReviewSchema),
  reviewController.update,
);

// DELETE:
router.delete("/:id", reviewController.delete);

module.exports = router;
