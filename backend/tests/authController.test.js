const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const User = require("../models/User");
const env = require("../config/env");

const {
  register,
  login,
  getProfile,
} = require("../controllers/authController");

jest.mock("../models/User", () => ({
  findOne: jest.fn(),
  findById: jest.fn(),
  create: jest.fn(),
}));

jest.mock("bcryptjs", () => ({
  hash: jest.fn(),
  compare: jest.fn(),
}));

function createResponse() {
  const res = {
    status: jest.fn(),
    json: jest.fn(),
  };

  res.status.mockReturnValue(res);
  res.json.mockReturnValue(res);

  return res;
}

function createNext() {
  return jest.fn();
}

describe("Authentication Controller", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("register", () => {
    it("should reject missing registration fields", async () => {
      const req = { body: {} };
      const res = createResponse();
      const next = createNext();

      await register(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(User.findOne).not.toHaveBeenCalled();
      expect(User.create).not.toHaveBeenCalled();
    });

    it("should reject an invalid email", async () => {
      const req = {
        body: {
          name: "Test Customer",
          email: "invalid-email",
          password: "StrongPassword123",
        },
      };
      const res = createResponse();

      await register(req, res, createNext());

      expect(res.status).toHaveBeenCalledWith(400);
      expect(User.create).not.toHaveBeenCalled();
    });

    it("should reject a password exceeding bcrypt's 72-byte limit", async () => {
      const req = {
        body: {
          name: "Test Customer",
          email: "customer@example.com",
          password: "a".repeat(73),
        },
      };
      const res = createResponse();

      await register(req, res, createNext());

      expect(res.status).toHaveBeenCalledWith(400);
      expect(User.create).not.toHaveBeenCalled();
    });

    it("should reject an existing email", async () => {
      User.findOne.mockResolvedValue({ _id: "existing-user" });

      const req = {
        body: {
          name: "Test Customer",
          email: "Customer@Example.com",
          password: "StrongPassword123",
        },
      };
      const res = createResponse();

      await register(req, res, createNext());

      expect(User.findOne).toHaveBeenCalledWith({
        email: "customer@example.com",
      });
      expect(res.status).toHaveBeenCalledWith(409);
      expect(User.create).not.toHaveBeenCalled();
    });

    it("should hash the password and register a customer", async () => {
      User.findOne.mockResolvedValue(null);
      bcrypt.hash.mockResolvedValue("hashed-password");

      const savedUser = {
        toJSON: () => ({
          _id: "new-user",
          name: "Test Customer",
          email: "customer@example.com",
          role: "customer",
        }),
      };

      User.create.mockResolvedValue(savedUser);

      const req = {
        body: {
          name: " Test Customer ",
          email: "Customer@Example.com",
          password: "StrongPassword123",
          role: "admin",
        },
      };
      const res = createResponse();

      await register(req, res, createNext());

      expect(bcrypt.hash).toHaveBeenCalledWith(
        "StrongPassword123",
        12
      );

      expect(User.create).toHaveBeenCalledWith({
        name: "Test Customer",
        email: "customer@example.com",
        password: "hashed-password",
        role: "customer",
      });

      expect(res.status).toHaveBeenCalledWith(201);
    });
  });

  describe("login", () => {
    it("should reject missing login fields", async () => {
      const req = { body: {} };
      const res = createResponse();

      await login(req, res, createNext());

      expect(res.status).toHaveBeenCalledWith(400);
      expect(User.findOne).not.toHaveBeenCalled();
    });

    it("should reject a user that does not exist", async () => {
      const query = {
        select: jest.fn().mockResolvedValue(null),
      };
      User.findOne.mockReturnValue(query);

      const req = {
        body: {
          email: "customer@example.com",
          password: "StrongPassword123",
        },
      };
      const res = createResponse();

      await login(req, res, createNext());

      expect(User.findOne).toHaveBeenCalledWith({
        email: "customer@example.com",
      });
      expect(query.select).toHaveBeenCalledWith("+password");
      expect(res.status).toHaveBeenCalledWith(401);
    });

    it("should reject inactive accounts", async () => {
      const query = {
        select: jest.fn().mockResolvedValue({
          isActive: false,
        }),
      };
      User.findOne.mockReturnValue(query);

      const req = {
        body: {
          email: "customer@example.com",
          password: "StrongPassword123",
        },
      };
      const res = createResponse();

      await login(req, res, createNext());

      expect(res.status).toHaveBeenCalledWith(401);
      expect(bcrypt.compare).not.toHaveBeenCalled();
    });

    it("should reject an incorrect password", async () => {
      const query = {
        select: jest.fn().mockResolvedValue({
          isActive: true,
          password: "hashed-password",
        }),
      };
      User.findOne.mockReturnValue(query);
      bcrypt.compare.mockResolvedValue(false);

      const req = {
        body: {
          email: "customer@example.com",
          password: "WrongPassword123",
        },
      };
      const res = createResponse();

      await login(req, res, createNext());

      expect(bcrypt.compare).toHaveBeenCalledWith(
        "WrongPassword123",
        "hashed-password"
      );
      expect(res.status).toHaveBeenCalledWith(401);
    });

    it("should issue a JWT for valid credentials", async () => {
      const user = {
        _id: { toString: () => "customer-123" },
        role: "customer",
        isActive: true,
        password: "hashed-password",
        toJSON: () => ({
          _id: "customer-123",
          email: "customer@example.com",
          role: "customer",
        }),
      };

      const query = {
        select: jest.fn().mockResolvedValue(user),
      };

      User.findOne.mockReturnValue(query);
      bcrypt.compare.mockResolvedValue(true);

      const req = {
        body: {
          email: "Customer@Example.com",
          password: "StrongPassword123",
        },
      };
      const res = createResponse();

      await login(req, res, createNext());

      expect(res.status).toHaveBeenCalledWith(200);

      const responseBody = res.json.mock.calls[0][0];

      expect(responseBody.success).toBe(true);
      expect(typeof responseBody.token).toBe("string");

      const decoded = jwt.verify(responseBody.token, env.JWT_SECRET, {
        algorithms: ["HS256"],
      });

      expect(decoded.sub).toBe("customer-123");
      expect(decoded.role).toBe("customer");
    });
  });

  describe("getProfile", () => {
    it("should return the authenticated user's profile", async () => {
      const user = {
                isActive: true,toJSON: () => ({
          _id: "customer-123",
          email: "customer@example.com",
        }),
      };

      User.findById.mockResolvedValue(user);

      const req = {
        user: { id: "customer-123" },
      };
      const res = createResponse();

      await getProfile(req, res, createNext());

      expect(User.findById).toHaveBeenCalledWith("customer-123");
      expect(res.status).toHaveBeenCalledWith(200);
    });

    it("should return 404 when the account does not exist", async () => {
      User.findById.mockResolvedValue(null);

      const req = {
        user: { id: "missing-user" },
      };
      const res = createResponse();

      await getProfile(req, res, createNext());

      expect(res.status).toHaveBeenCalledWith(404);
    });

    it("should return 404 for an inactive account", async () => {
      User.findById.mockResolvedValue({
        isActive: false,
      });

      const req = {
        user: { id: "inactive-user" },
      };
      const res = createResponse();

      await getProfile(req, res, createNext());

      expect(res.status).toHaveBeenCalledWith(404);
    });

    it("should pass unexpected database errors to error middleware", async () => {
      const databaseError = new Error("Database unavailable");
      User.findById.mockRejectedValue(databaseError);

      const req = {
        user: { id: "customer-123" },
      };
      const res = createResponse();
      const next = createNext();

      await getProfile(req, res, next);

      expect(next).toHaveBeenCalledWith(databaseError);
    });
  });
});


