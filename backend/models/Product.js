const mongoose = require("mongoose");

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Product name is required."],
      trim: true,
      minlength: 2,
      maxlength: 120,
    },

    slug: {
      type: String,
      required: [true, "Product slug is required."],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 150,
      match: [/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Product slug is invalid."],
    },

    description: {
      type: String,
      required: [true, "Product description is required."],
      trim: true,
      minlength: 10,
      maxlength: 5000,
    },

    category: {
      type: String,
      required: [true, "Product category is required."],
      trim: true,
      maxlength: 80,
      index: true,
    },

    price: {
      type: Number,
      required: [true, "Product price is required."],
      min: [0.01, "Product price must be greater than zero."],
    },

    discountPrice: {
      type: Number,
      default: null,
      min: [0.01, "Discount price must be greater than zero."],
      validate: {
        validator(value) {
          return value == null || value < this.price;
        },
        message: "Discount price must be lower than the regular price.",
      },
    },

    sku: {
      type: String,
      required: [true, "Product SKU is required."],
      unique: true,
      uppercase: true,
      trim: true,
      maxlength: 64,
    },

    stock: {
      type: Number,
      required: [true, "Stock quantity is required."],
      min: [0, "Stock cannot be negative."],
      default: 0,
      validate: {
        validator: Number.isInteger,
        message: "Stock quantity must be a whole number.",
      },
    },

    images: {
      type: [String],
      default: [],
      validate: {
        validator(images) {
          return (
            Array.isArray(images) &&
            images.length <= 10 &&
            images.every(
              (image) =>
                typeof image === "string" &&
                image.trim().length > 0 &&
                image.length <= 2048
            )
          );
        },
        message: "Provide up to 10 valid product image references.",
      },
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    isFeatured: {
      type: Boolean,
      default: false,
    },

    rating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },

    reviewCount: {
      type: Number,
      default: 0,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: "Review count must be a whole number.",
      },
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
  }
);

productSchema.index({ name: "text", description: "text" });
productSchema.index({ isActive: 1, isFeatured: 1 });

module.exports = mongoose.model("Product", productSchema);
