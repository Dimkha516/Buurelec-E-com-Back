const express = require("express");
const contactMessageController = require("../controllers/contactMessage.controller");
const validateMiddleware = require("../middlewares/validate.middleware");
const {
  createContactMessageSchema,
  updateContactMessageSchema,
} = require("../validators/contactMessage.validator");
const { requireAdmin, stripFields } = require("../middlewares/auth.middleware");
const router = express.Router();

// Anyone can send a message; reading and managing them is admin-only
router.use(requireAdmin({ except: ["POST"] }));

// GET_ALL:
router.get("/", contactMessageController.getAll);

// POST:
router.post(
  "/",
  validateMiddleware(createContactMessageSchema),
  stripFields("userId", "status"),
  contactMessageController.create,
);

// GET_BY_ID:
router.get("/:id", contactMessageController.getOne);

// UPDATE:
router.put(
  "/:id",
  validateMiddleware(updateContactMessageSchema),
  contactMessageController.update,
);

// DELETE:
router.delete("/:id", contactMessageController.delete);

module.exports = router;
