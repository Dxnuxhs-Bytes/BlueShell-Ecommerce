jest.mock("../controllers/cartController", () => ({
  getCart: jest.fn((req, res) => res.status(200).json({ success: true, route: "getCart" })),
  addItem: jest.fn((req, res) => res.status(200).json({ success: true, route: "addItem" })),
  updateItemQuantity: jest.fn((req, res) => res.status(200).json({ success: true, route: "updateItemQuantity" })),
  removeItem: jest.fn((req, res) => res.status(200).json({ success: true, route: "removeItem" })),
  clearCart: jest.fn((req, res) => res.status(200).json({ success: true, route: "clearCart" })),
}));

const express = require("express");
const request = require("supertest");
const jwt = require("jsonwebtoken");

const env = require("../config/env");
const cartController = require("../controllers/cartController");
const cartRoutes = require("../routes/cartRoutes");

const app = express();
app.use(express.json());
app.use("/api/cart", cartRoutes);

describe("Cart Routes", () => {
  let token;

  beforeEach(() => {
    jest.clearAllMocks();

    token = jwt.sign(
      {
        sub: "507f1f77bcf86cd799439011",
        role: "customer",
      },
      env.JWT_SECRET,
      {
        expiresIn: "5m",
        algorithm: "HS256",
      }
    );
  });

  const authenticated = () => ({
    Authorization: `Bearer ${token}`,
  });

  it("should reject unauthenticated requests to GET /", async () => {
    const response = await request(app).get("/api/cart");

    expect(response.status).toBe(401);
    expect(cartController.getCart).not.toHaveBeenCalled();
  });

  it("should reject unauthenticated requests to POST /items", async () => {
    const response = await request(app).post("/api/cart/items");

    expect(response.status).toBe(401);
    expect(cartController.addItem).not.toHaveBeenCalled();
  });

  it("should reject unauthenticated requests to PATCH /items/:productId", async () => {
    const response = await request(app)
      .patch("/api/cart/items/507f1f77bcf86cd799439011");

    expect(response.status).toBe(401);
    expect(cartController.updateItemQuantity).not.toHaveBeenCalled();
  });

  it("should reject unauthenticated requests to DELETE /items/:productId", async () => {
    const response = await request(app)
      .delete("/api/cart/items/507f1f77bcf86cd799439011");

    expect(response.status).toBe(401);
    expect(cartController.removeItem).not.toHaveBeenCalled();
  });

  it("should reject unauthenticated requests to DELETE /", async () => {
    const response = await request(app).delete("/api/cart");

    expect(response.status).toBe(401);
    expect(cartController.clearCart).not.toHaveBeenCalled();
  });

  it("should allow an authenticated customer to access GET /", async () => {
    const response = await request(app)
      .get("/api/cart")
      .set(authenticated());

    expect(response.status).toBe(200);
    expect(response.body.route).toBe("getCart");
    expect(cartController.getCart).toHaveBeenCalled();
  });

  it("should allow an authenticated customer to add an item", async () => {
    const response = await request(app)
      .post("/api/cart/items")
      .set(authenticated())
      .send({ productId: "507f1f77bcf86cd799439011", quantity: 1 });

    expect(response.status).toBe(200);
    expect(response.body.route).toBe("addItem");
    expect(cartController.addItem).toHaveBeenCalled();
  });

  it("should allow an authenticated customer to update an item", async () => {
    const response = await request(app)
      .patch("/api/cart/items/507f1f77bcf86cd799439011")
      .set(authenticated())
      .send({ quantity: 2 });

    expect(response.status).toBe(200);
    expect(response.body.route).toBe("updateItemQuantity");
    expect(cartController.updateItemQuantity).toHaveBeenCalled();
  });

  it("should allow an authenticated customer to remove an item", async () => {
    const response = await request(app)
      .delete("/api/cart/items/507f1f77bcf86cd799439011")
      .set(authenticated());

    expect(response.status).toBe(200);
    expect(response.body.route).toBe("removeItem");
    expect(cartController.removeItem).toHaveBeenCalled();
  });

  it("should allow an authenticated customer to clear the cart", async () => {
    const response = await request(app)
      .delete("/api/cart")
      .set(authenticated());

    expect(response.status).toBe(200);
    expect(response.body.route).toBe("clearCart");
    expect(cartController.clearCart).toHaveBeenCalled();
  });
});
