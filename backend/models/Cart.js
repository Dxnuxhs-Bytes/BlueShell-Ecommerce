const mongoose = require("mongoose");

const cartItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: [true, "Cart product is required."],
    },

    quantity: {
      type: Number,
      required: [true, "Item quantity is required."],
      min: [1, "Quantity must be at least 1."],
      max: [99, "Quantity cannot exceed 99."],
      default: 1,
      validate: {
        validator: Number.isInteger,
        message: "Quantity must be a whole number.",
      },
    },
  },
  {
    _id: false,
  }
);

const cartSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Cart owner is required."],
      unique: true,
      index: true,
    },

    items: {
      type: [cartItemSchema],
      default: [],
      validate: {
        validator(items) {
          if (!Array.isArray(items)) return false;

          const productIds = items.map((item) =>
            item.product ? item.product.toString() : ""
          );

          return (
            items.length <= 50 &&
            productIds.every(Boolean) &&
            new Set(productIds).size === productIds.length
          );
        },
        message: "A cart can contain up to 50 unique products.",
      },
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Cart", cartSchema);
