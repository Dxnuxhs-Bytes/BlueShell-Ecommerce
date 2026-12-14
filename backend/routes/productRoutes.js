const express = require("express");

const {
  getProducts,
  getProductBySlug,
  createProduct,
  updateProduct,
  deactivateProduct,
} = require("../controllers/productController");

const {
  authenticateToken,
  authorizeRoles,
} = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/", getProducts);
router.get("/:slug", getProductBySlug);

router.post(
  "/",
  authenticateToken,
  authorizeRoles("admin"),
  createProduct
);

router.patch(
  "/:id",
  authenticateToken,
  authorizeRoles("admin"),
  updateProduct
);

router.delete(
  "/:id",
  authenticateToken,
  authorizeRoles("admin"),
  deactivateProduct
);

module.exports = router;
