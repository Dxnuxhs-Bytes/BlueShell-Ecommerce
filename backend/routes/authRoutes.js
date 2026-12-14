const express = require("express");

const {
  register,
  login,
  getProfile,
} = require("../controllers/authController");

const {
  authenticateToken,
} = require("../middleware/authMiddleware");

const {
  loginLimiter,
} = require("../middleware/rateLimitMiddleware");

const router = express.Router();

router.post("/register", register);
router.post("/login", loginLimiter, login);
router.get("/profile", authenticateToken, getProfile);

module.exports = router;
