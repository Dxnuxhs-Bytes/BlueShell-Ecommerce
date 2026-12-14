jest.mock("../models/Cart", () => jest.fn());
jest.mock("../models/Product", () => ({
  findOne: jest.fn(),
}));

const mongoose = require("mongoose");
const Cart = require("../models/Cart");
const Product = require("../models/Product");

const {
  getCart,
  addItem,
  updateItemQuantity,
  removeItem,
  clearCart,
} = require("../controllers/cartController");

describe("Cart Controller", () => {
  const userId = new mongoose.Types.ObjectId().toString();
  const productId = new mongoose.Types.ObjectId().toString();

  let req;
  let res;
  let next;
  let mockCart;

  beforeEach(() => {
    jest.clearAllMocks();

    req = {
      user: { id: userId },
      body: {},
      params: {},
    };

    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };

    next = jest.fn();

    mockCart = {
      user: userId,
      items: [],
      save: jest.fn().mockResolvedValue(undefined),
      populate: jest.fn().mockResolvedValue(undefined),
    };

    Cart.mockImplementation(() => mockCart);
  });

  describe("getCart", () => {
    it("should return the authenticated user's cart", async () => {
      const populate = jest.fn().mockResolvedValue(mockCart);
      Cart.findOne = jest.fn().mockReturnValue({ populate });

      await getCart(req, res, next);

      expect(Cart.findOne).toHaveBeenCalledWith({ user: userId });
      expect(populate).toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        cart: mockCart,
      });
    });

    it("should return an empty cart when none exists", async () => {
      const populate = jest.fn().mockResolvedValue(null);
      Cart.findOne = jest.fn().mockReturnValue({ populate });

      await getCart(req, res, next);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        cart: { items: [] },
      });
    });

    it("should pass database errors to next", async () => {
      const error = new Error("Database failure");
      Cart.findOne = jest.fn().mockReturnValue({
        populate: jest.fn().mockRejectedValue(error),
      });

      await getCart(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
    });
  });

  describe("addItem", () => {
    it("should reject an invalid product ID", async () => {
      req.body = { productId: "invalid-id", quantity: 1 };

      await addItem(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(Product.findOne).not.toHaveBeenCalled();
    });

    it("should reject an invalid quantity", async () => {
      req.body = { productId, quantity: 1.5 };

      await addItem(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(Product.findOne).not.toHaveBeenCalled();
    });

    it("should reject a product that does not exist", async () => {
      req.body = { productId, quantity: 1 };
      Product.findOne = jest.fn().mockResolvedValue(null);

      await addItem(req, res, next);

      expect(Product.findOne).toHaveBeenCalledWith({
        _id: productId,
        isActive: true,
      });
      expect(res.status).toHaveBeenCalledWith(404);
    });

    it("should reject a quantity exceeding available stock", async () => {
      req.body = { productId, quantity: 5 };
      Product.findOne = jest.fn().mockResolvedValue({
        _id: productId,
        stock: 3,
      });

      await addItem(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(Cart.findOne).not.toHaveBeenCalled();
    });

    it("should create a cart and add a product", async () => {
      req.body = { productId, quantity: 2 };
      Product.findOne = jest.fn().mockResolvedValue({
        _id: productId,
        stock: 10,
      });
      Cart.findOne = jest.fn().mockResolvedValue(null);

      await addItem(req, res, next);

      expect(Cart).toHaveBeenCalledWith({
        user: userId,
        items: [],
      });
      expect(mockCart.items).toEqual([
        { product: expect.anything(), quantity: 2 },
      ]);
      expect(mockCart.save).toHaveBeenCalled();
      expect(mockCart.populate).toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(200);
    });

    it("should increase the quantity of an existing item", async () => {
      mockCart.items = [
        { product: { toString: () => productId }, quantity: 2 },
      ];
      req.body = { productId, quantity: 3 };
      Product.findOne = jest.fn().mockResolvedValue({
        _id: productId,
        stock: 10,
      });
      Cart.findOne = jest.fn().mockResolvedValue(mockCart);

      await addItem(req, res, next);

      expect(mockCart.items[0].quantity).toBe(5);
      expect(mockCart.save).toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(200);
    });

    it("should reject an existing item quantity above 99", async () => {
      mockCart.items = [
        { product: { toString: () => productId }, quantity: 98 },
      ];
      req.body = { productId, quantity: 2 };
      Product.findOne = jest.fn().mockResolvedValue({
        _id: productId,
        stock: 200,
      });
      Cart.findOne = jest.fn().mockResolvedValue(mockCart);

      await addItem(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(mockCart.save).not.toHaveBeenCalled();
    });

    it("should reject adding a 51st product", async () => {
      mockCart.items = Array.from({ length: 50 }, (_, index) => ({
        product: { toString: () => `product-${index}` },
        quantity: 1,
      }));
      req.body = { productId, quantity: 1 };
      Product.findOne = jest.fn().mockResolvedValue({
        _id: productId,
        stock: 10,
      });
      Cart.findOne = jest.fn().mockResolvedValue(mockCart);

      await addItem(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(mockCart.save).not.toHaveBeenCalled();
    });
  });

  describe("updateItemQuantity", () => {
    it("should reject an invalid product ID", async () => {
      req.params.productId = "invalid-id";
      req.body.quantity = 2;

      await updateItemQuantity(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(Cart.findOne).not.toHaveBeenCalled();
    });

    it("should reject a quantity outside the allowed range", async () => {
      req.params.productId = productId;
      req.body.quantity = 0;

      await updateItemQuantity(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(Cart.findOne).not.toHaveBeenCalled();
    });

    it("should update an existing item quantity", async () => {
      mockCart.items = [
        { product: { toString: () => productId }, quantity: 1 },
      ];
      req.params.productId = productId;
      req.body.quantity = 4;
      Cart.findOne = jest.fn().mockResolvedValue(mockCart);
      Product.findOne = jest.fn().mockResolvedValue({
        _id: productId,
        stock: 10,
      });

      await updateItemQuantity(req, res, next);

      expect(mockCart.items[0].quantity).toBe(4);
      expect(mockCart.save).toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(200);
    });

    it("should reject a quantity exceeding stock", async () => {
      mockCart.items = [
        { product: { toString: () => productId }, quantity: 1 },
      ];
      req.params.productId = productId;
      req.body.quantity = 5;
      Cart.findOne = jest.fn().mockResolvedValue(mockCart);
      Product.findOne = jest.fn().mockResolvedValue({
        _id: productId,
        stock: 2,
      });

      await updateItemQuantity(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(mockCart.save).not.toHaveBeenCalled();
    });
  });

  describe("removeItem", () => {
    it("should remove an item from the cart", async () => {
      mockCart.items = [
        { product: { toString: () => productId }, quantity: 2 },
      ];
      req.params.productId = productId;
      Cart.findOne = jest.fn().mockResolvedValue(mockCart);

      await removeItem(req, res, next);

      expect(mockCart.items).toHaveLength(0);
      expect(mockCart.save).toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(200);
    });

    it("should return 404 when the item is not in the cart", async () => {
      req.params.productId = productId;
      Cart.findOne = jest.fn().mockResolvedValue(mockCart);

      await removeItem(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(mockCart.save).not.toHaveBeenCalled();
    });
  });

  describe("clearCart", () => {
    it("should clear all cart items", async () => {
      mockCart.items = [
        { product: { toString: () => productId }, quantity: 2 },
      ];
      Cart.findOne = jest.fn().mockResolvedValue(mockCart);

      await clearCart(req, res, next);

      expect(mockCart.items).toHaveLength(0);
      expect(mockCart.save).toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(200);
    });

    it("should return success when the cart does not exist", async () => {
      Cart.findOne = jest.fn().mockResolvedValue(null);

      await clearCart(req, res, next);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Cart is already empty.",
        cart: { items: [] },
      });
    });
  });
});
