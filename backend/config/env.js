const dotenv = require("dotenv");
const path = require("path");

dotenv.config({ path: path.resolve(__dirname, "../.env") });

const NODE_ENV = process.env.NODE_ENV || "development";
const PORT = Number(process.env.PORT || 5000);
const JWT_SECRET = process.env.JWT_SECRET || "";
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "1d";
const MONGO_URI = process.env.MONGO_URI || "";
const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:5173";

const paymentValue = process.env.PAYMENT_ENABLED || "false";

if (!["development", "test", "production"].includes(NODE_ENV)) {
  throw new Error("NODE_ENV must be development, test, or production.");
}

if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
  throw new Error("PORT must be a valid port between 1 and 65535.");
}

if (JWT_SECRET.length < 32) {
  throw new Error("JWT_SECRET must contain at least 32 characters.");
}

if (
  typeof JWT_EXPIRES_IN !== "string" ||
  !/^\d+(\s*[smhd])?$/.test(JWT_EXPIRES_IN)
) {
  throw new Error("JWT_EXPIRES_IN must be a valid duration such as 15m, 1h, or 1d.");
}

if (NODE_ENV !== "test") {
  if (!MONGO_URI) {
    throw new Error("MONGO_URI is required outside the test environment.");
  }

  if (!/^mongodb(\+srv)?:\/\//i.test(MONGO_URI)) {
    throw new Error("MONGO_URI must use mongodb:// or mongodb+srv://.");
  }
}

if (!["true", "false"].includes(paymentValue)) {
  throw new Error("PAYMENT_ENABLED must be either true or false.");
}

const PAYMENT_ENABLED = paymentValue === "true";

let frontendUrl;

try {
  frontendUrl = new URL(FRONTEND_URL);
} catch {
  throw new Error("FRONTEND_URL must be a valid URL.");
}

if (!["http:", "https:"].includes(frontendUrl.protocol)) {
  throw new Error("FRONTEND_URL must use HTTP or HTTPS.");
}

if (frontendUrl.origin !== FRONTEND_URL.replace(/\/$/, "")) {
  throw new Error("FRONTEND_URL must contain only the origin, without a path.");
}

if (
  NODE_ENV === "production" &&
  (frontendUrl.protocol !== "https:" ||
    ["localhost", "127.0.0.1", "::1"].includes(frontendUrl.hostname))
) {
  throw new Error("Production FRONTEND_URL must use a public HTTPS origin.");
}

if (
  PAYMENT_ENABLED &&
  (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET)
) {
  throw new Error("Razorpay credentials are required when payments are enabled.");
}

if (
  PAYMENT_ENABLED &&
  NODE_ENV !== "production" &&
  process.env.RAZORPAY_KEY_ID.startsWith("rzp_live_")
) {
  throw new Error("Live Razorpay credentials are not permitted outside production.");
}

module.exports = Object.freeze({
  NODE_ENV,
  PORT,
  JWT_SECRET,
  JWT_EXPIRES_IN,
  MONGO_URI,
  FRONTEND_URL,
  PAYMENT_ENABLED,
  RAZORPAY_KEY_ID: PAYMENT_ENABLED ? process.env.RAZORPAY_KEY_ID : "",
  RAZORPAY_KEY_SECRET: PAYMENT_ENABLED ? process.env.RAZORPAY_KEY_SECRET : "",
});
