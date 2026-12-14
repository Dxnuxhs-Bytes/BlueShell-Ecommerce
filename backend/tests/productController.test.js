jest.mock("../models/Product", () => ({
  find: jest.fn(),
  countDocuments: jest.fn(),
  findOne: jest.fn(),
  create: jest.fn(),
  findById: jest.fn(),
}));

const mongoose = require("mongoose");
const Product = require("../models/Product");

const {
  getProducts,
  getProductBySlug,
  createProduct,
  updateProduct,
  deactivateProduct,
} = require("../controllers/productController");

describe("Product Controller", () => {
  let req;
  let res;
  let next;

  beforeEach(() => {
    jest.clearAllMocks();

    req = {
      query: {},
      params: {},
      body: {},
    };

    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };

    next = jest.fn();
  });

  describe("getProducts", () => {
    it("should return paginated active products without exposing SKU", async () => {
      const products = [{ name: "Wireless Headphones" }];
      const query = {
        select: jest.fn().mockReturnThis(),
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue(products),
      };

      Product.find.mockReturnValue(query);
      Product.countDocuments.mockResolvedValue(1);

      await getProducts(req, res, next);

      expect(Product.find).toHaveBeenCalledWith({ isActive: true });
      expect(query.select).toHaveBeenCalledWith("-sku");
      expect(query.skip).toHaveBeenCalledWith(0);
      expect(query.limit).toHaveBeenCalledWith(12);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        products,
        pagination: {
          page: 1,
          limit: 12,
          total: 1,
          totalPages: 1,
        },
      });
    });

    it("should apply category, featured and search filters", async () => {
      req.query = {
        category: " Electronics ",
        featured: "true",
        search: "headphones",
      };

      const query = {
        select: jest.fn().mockReturnThis(),
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue([]),
      };

      Product.find.mockReturnValue(query);
      Product.countDocuments.mockResolvedValue(0);

      await getProducts(req, res, next);

      const filter = Product.find.mock.calls[0][0];

      expect(filter.isActive).toBe(true);
      expect(filter.category).toBe("Electronics");
      expect(filter.isFeatured).toBe(true);
      expect(filter.$or).toHaveLength(2);
      expect(filter.$or[0].name.$regex).toBe("headphones");
    });

    it("should reject invalid pagination", async () => {
      req.query.page = "0";

      await getProducts(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(Product.find).not.toHaveBeenCalled();
    });

    it("should reject a limit greater than 100", async () => {
      req.query.limit = "101";

      await getProducts(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(Product.find).not.toHaveBeenCalled();
    });

    it("should reject an invalid featured filter", async () => {
      req.query.featured = "yes";

      await getProducts(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(Product.find).not.toHaveBeenCalled();
    });

    it("should reject search text longer than 100 characters", async () => {
      req.query.search = "a".repeat(101);

      await getProducts(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(Product.find).not.toHaveBeenCalled();
    });

    it("should pass unexpected database errors to error middleware", async () => {
      Product.find.mockImplementation(() => {
        throw new Error("Database unavailable");
      });

      await getProducts(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ message: "Database unavailable" })
      );
    });
  });

  describe("getProductBySlug", () => {
    it("should return an active product by slug", async () => {
      const product = { name: "Wireless Headphones" };
      const query = {
        select: jest.fn().mockResolvedValue(product),
      };

      Product.findOne.mockReturnValue(query);
      req.params.slug = "wireless-headphones";

      await getProductBySlug(req, res, next);

      expect(Product.findOne).toHaveBeenCalledWith({
        slug: "wireless-headphones",
        isActive: true,
      });
      expect(query.select).toHaveBeenCalledWith("-sku");
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        product,
      });
    });

    it("should return 404 when the product does not exist", async () => {
      Product.findOne.mockReturnValue({
        select: jest.fn().mockResolvedValue(null),
      });

      req.params.slug = "missing-product";

      await getProductBySlug(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
    });
  });

  describe("createProduct", () => {
    it("should create a product using only permitted fields", async () => {
      const product = { name: "Wireless Headphones" };
      Product.create.mockResolvedValue(product);

      req.body = {
        name: "Wireless Headphones",
        price: 2999,
        rating: 5,
        reviewCount: 100,
        unknownField: "ignored",
      };

      await createProduct(req, res, next);

      expect(Product.create).toHaveBeenCalledWith({
        name: "Wireless Headphones",
        price: 2999,
      });
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Product created successfully.",
        product,
      });
    });

    it("should return 409 for duplicate product identifiers", async () => {
      Product.create.mockRejectedValue({ code: 11000 });

      await createProduct(req, res, next);

      expect(res.status).toHaveBeenCalledWith(409);
    });

    it("should return 400 for Mongoose validation errors", async () => {
      const error = new mongoose.Error.ValidationError();

      Product.create.mockRejectedValue(error);

      await createProduct(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
    });
  });

  describe("updateProduct", () => {
    const validId = "507f1f77bcf86cd799439011";

    it("should reject an invalid product ID", async () => {
      req.params.id = "invalid-id";

      await updateProduct(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(Product.findById).not.toHaveBeenCalled();
    });

    it("should reject updates without permitted fields", async () => {
      req.params.id = validId;
      req.body = { rating: 5, reviewCount: 10 };

      await updateProduct(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(Product.findById).not.toHaveBeenCalled();
    });

    it("should update a product successfully", async () => {
      const product = {
        name: "Old Name",
        save: jest.fn().mockResolvedValue(true),
      };

      Product.findById.mockResolvedValue(product);

      req.params.id = validId;
      req.body = { name: "Updated Name" };

      await updateProduct(req, res, next);

      expect(Product.findById).toHaveBeenCalledWith(validId);
      expect(product.name).toBe("Updated Name");
      expect(product.save).toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(200);
    });

    it("should return 404 when the product does not exist", async () => {
      Product.findById.mockResolvedValue(null);

      req.params.id = validId;
      req.body = { name: "Updated Name" };

      await updateProduct(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
    });
  });

  describe("deactivateProduct", () => {
    const validId = "507f1f77bcf86cd799439011";

    it("should reject an invalid product ID", async () => {
      req.params.id = "invalid-id";

      await deactivateProduct(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(Product.findById).not.toHaveBeenCalled();
    });

    it("should deactivate an existing product", async () => {
      const product = {
        isActive: true,
        save: jest.fn().mockResolvedValue(true),
      };

      Product.findById.mockResolvedValue(product);
      req.params.id = validId;

      await deactivateProduct(req, res, next);

      expect(product.isActive).toBe(false);
      expect(product.save).toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(200);
    });

    it("should return 404 when the product does not exist", async () => {
      Product.findById.mockResolvedValue(null);
      req.params.id = validId;

      await deactivateProduct(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
    });
  });
});
