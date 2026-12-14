const express = require("express");

const {
  getCart,
  addItem,
  updateItemQuantity,
  removeItem,
  clearCart,
} = require("../controllers/cartController");

const {
  authenticateToken,
} = require("../middleware/authMiddleware");

const router = express.Router();

router.use(authenticateToken);

router.get("/", getCart);
router.post("/items", addItem);
router.patch("/items/:productId", updateItemQuantity);
router.delete("/items/:productId", removeItem);
router.delete("/", clearCart);

module.exports = router;
