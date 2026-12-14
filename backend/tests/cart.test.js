const mongoose = require("mongoose");
const Cart = require("../models/Cart");

describe("Cart Model", () => {
  const validUserId = new mongoose.Types.ObjectId();
  const validProductId = new mongoose.Types.ObjectId();

  function createCart(overrides = {}) {
    return new Cart({
      user: validUserId,
      items: [
        {
          product: validProductId,
          quantity: 2,
        },
      ],
      ...overrides,
    });
  }

  it("should accept a valid cart", async () => {
    const cart = createCart();

    await expect(cart.validate()).resolves.toBeUndefined();
  });

  it("should default to an empty items array", () => {
    const cart = new Cart({ user: validUserId });

    expect(cart.items).toHaveLength(0);
  });

  it("should reject a cart without an owner", async () => {
    const cart = new Cart({
      items: [],
    });

    await expect(cart.validate()).rejects.toThrow();
    const error = await cart.validate().catch((validationError) => validationError);
    expect(error.errors.user).toBeDefined();
  });

  it("should reject a missing product reference", async () => {
    const cart = createCart({
      items: [{ quantity: 1 }],
    });

    await expect(cart.validate()).rejects.toThrow();
  });

  it("should reject a quantity below 1", async () => {
    const cart = createCart({
      items: [{ product: validProductId, quantity: 0 }],
    });

    await expect(cart.validate()).rejects.toThrow();
  });

  it("should reject a quantity above 99", async () => {
    const cart = createCart({
      items: [{ product: validProductId, quantity: 100 }],
    });

    await expect(cart.validate()).rejects.toThrow();
  });

  it("should reject fractional quantities", async () => {
    const cart = createCart({
      items: [{ product: validProductId, quantity: 1.5 }],
    });

    await expect(cart.validate()).rejects.toThrow();
  });

  it("should reject duplicate products", async () => {
    const cart = createCart({
      items: [
        { product: validProductId, quantity: 1 },
        { product: validProductId, quantity: 2 },
      ],
    });

    await expect(cart.validate()).rejects.toThrow();
  });

  it("should reject more than 50 products", async () => {
    const items = Array.from({ length: 51 }, () => ({
      product: new mongoose.Types.ObjectId(),
      quantity: 1,
    }));

    const cart = createCart({ items });

    await expect(cart.validate()).rejects.toThrow();
  });

  it("should accept exactly 50 unique products", async () => {
    const items = Array.from({ length: 50 }, () => ({
      product: new mongoose.Types.ObjectId(),
      quantity: 1,
    }));

    const cart = createCart({ items });

    await expect(cart.validate()).resolves.toBeUndefined();
  });

  it("should enable timestamps", () => {
    const cart = new Cart({ user: validUserId });

    expect(cart.schema.options.timestamps).toBe(true);
  });

  it("should define a unique cart owner index", () => {
    const userIndex = Cart.schema.indexes().find(
      ([fields]) => fields.user === 1
    );

    expect(userIndex).toBeDefined();
    expect(userIndex[1].unique).toBe(true);
  });
});

