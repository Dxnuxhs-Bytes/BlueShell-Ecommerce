const jwt = require("jsonwebtoken");
const request = require("supertest");
const express = require("express");

const env = require("../config/env");

const {
  authenticateToken,
  authorizeRoles,
} = require("../middleware/authMiddleware");

const app = express();

app.get("/protected", authenticateToken, (req, res) => {
  res.status(200).json({
    success: true,
    user: req.user,
  });
});

app.get(
  "/admin",
  authenticateToken,
  authorizeRoles("admin"),
  (req, res) => {
    res.status(200).json({
      success: true,
      message: "Admin access granted.",
    });
  }
);

function createToken(payload, options = {}) {
  return jwt.sign(payload, env.JWT_SECRET, {
    algorithm: "HS256",
    ...options,
  });
}

describe("JWT Authentication Middleware", () => {
  it("should reject requests without an authorization header", async () => {
    const response = await request(app).get("/protected");

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
  });

  it("should reject malformed bearer authorization", async () => {
    const response = await request(app)
      .get("/protected")
      .set("Authorization", "Basic invalid-token");

    expect(response.status).toBe(401);
  });

  it("should reject an invalid token", async () => {
    const response = await request(app)
      .get("/protected")
      .set("Authorization", "Bearer invalid.token.value");

    expect(response.status).toBe(401);
  });

  it("should reject an expired token", async () => {
    const token = createToken(
      {
        sub: "customer-123",
        role: "customer",
      },
      { expiresIn: -1 }
    );

    const response = await request(app)
      .get("/protected")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(401);
    expect(response.body.message).toMatch(/expired/i);
  });

  it("should accept a valid customer token", async () => {
    const token = createToken({
      sub: "customer-123",
      role: "customer",
    });

    const response = await request(app)
      .get("/protected")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.user).toEqual({
      id: "customer-123",
      role: "customer",
    });
  });

  it("should reject a token containing an unsupported role", async () => {
    const token = createToken({
      sub: "customer-123",
      role: "superadmin",
    });

    const response = await request(app)
      .get("/protected")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(401);
  });

  it("should reject a token without a subject", async () => {
    const token = createToken({
      role: "customer",
    });

    const response = await request(app)
      .get("/protected")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(401);
  });

  it("should deny customer access to admin routes", async () => {
    const token = createToken({
      sub: "customer-123",
      role: "customer",
    });

    const response = await request(app)
      .get("/admin")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(403);
  });

  it("should allow admin access to admin routes", async () => {
    const token = createToken({
      sub: "admin-123",
      role: "admin",
    });

    const response = await request(app)
      .get("/admin")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.message).toBe("Admin access granted.");
  });
});
