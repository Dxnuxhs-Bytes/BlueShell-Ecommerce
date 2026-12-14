const Product = require("../models/Product");

describe("Product Model", () => {
  const validProduct = {
    name: "Wireless Headphones",
    slug: "wireless-headphones",
    description: "Premium wireless headphones with clear audio.",
    category: "Electronics",
    price: 2999,
    sku: "WH-001",
    stock: 25,
  };

  it("should create a valid product", async () => {
    const product = new Product(validProduct);

    await expect(product.validate()).resolves.toBeUndefined();
  });

  it("should apply default values", () => {
    const product = new Product(validProduct);

    expect(product.isActive).toBe(true);
    expect(product.isFeatured).toBe(false);
    expect(product.rating).toBe(0);
    expect(product.reviewCount).toBe(0);
    expect(product.images).toEqual([]);
  });

  it("should reject a missing product name", async () => {
    const product = new Product({ ...validProduct, name: "" });

    await expect(product.validate()).rejects.toThrow();
  });

  it("should reject an invalid slug", async () => {
    const product = new Product({
      ...validProduct,
      slug: "Invalid Product Slug",
    });

    await expect(product.validate()).rejects.toThrow();
  });

  it("should reject a negative price", async () => {
    const product = new Product({ ...validProduct, price: -10 });

    await expect(product.validate()).rejects.toThrow();
  });

  it("should reject a discount equal to the regular price", async () => {
    const product = new Product({
      ...validProduct,
      discountPrice: validProduct.price,
    });

    await expect(product.validate()).rejects.toThrow();
  });

  it("should accept a valid discount price", async () => {
    const product = new Product({
      ...validProduct,
      discountPrice: 2499,
    });

    await expect(product.validate()).resolves.toBeUndefined();
  });

  it("should reject negative stock", async () => {
    const product = new Product({ ...validProduct, stock: -1 });

    await expect(product.validate()).rejects.toThrow();
  });

  it("should reject fractional stock", async () => {
    const product = new Product({ ...validProduct, stock: 2.5 });

    await expect(product.validate()).rejects.toThrow();
  });

  it("should reject ratings greater than five", async () => {
    const product = new Product({ ...validProduct, rating: 6 });

    await expect(product.validate()).rejects.toThrow();
  });

  it("should reject more than ten images", async () => {
    const product = new Product({
      ...validProduct,
      images: Array(11).fill("https://example.com/image.jpg"),
    });

    await expect(product.validate()).rejects.toThrow();
  });

  it("should remove internal version information from JSON", () => {
    const product = new Product(validProduct);
    const output = product.toJSON();

    expect(output.__v).toBeUndefined();
    expect(output.name).toBe(validProduct.name);
  });
});
