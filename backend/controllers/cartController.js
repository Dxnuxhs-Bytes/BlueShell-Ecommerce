const mongoose = require("mongoose");

const Cart = require("../models/Cart");
const Product = require("../models/Product");

const populatedItems = {
  path: "items.product",
  select: "name slug price discountPrice images stock isActive",
};

function validateQuantity(quantity) {
  return (
    Number.isInteger(quantity) &&
    quantity >= 1 &&
    quantity <= 99
  );
}

function isValidProductId(id) {
  return mongoose.isValidObjectId(id);
}

async function getCart(req, res, next) {
  try {
    const cart = await Cart.findOne({
      user: req.user.id,
    }).populate(populatedItems);

    return res.status(200).json({
      success: true,
      cart: cart || { items: [] },
    });
  } catch (error) {
    return next(error);
  }
}

async function addItem(req, res, next) {
  try {
    const { productId, quantity = 1 } = req.body || {};

    if (!isValidProductId(productId)) {
      return res.status(400).json({
        success: false,
        message: "A valid product ID is required.",
      });
    }

    if (!validateQuantity(quantity)) {
      return res.status(400).json({
        success: false,
        message: "Quantity must be a whole number between 1 and 99.",
      });
    }

    const product = await Product.findOne({
      _id: productId,
      isActive: true,
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found.",
      });
    }

    if (product.stock < quantity) {
      return res.status(400).json({
        success: false,
        message: "Requested quantity exceeds available stock.",
      });
    }

    let cart = await Cart.findOne({
      user: req.user.id,
    });

    if (!cart) {
      cart = new Cart({
        user: req.user.id,
        items: [],
      });
    }

    const existingItem = cart.items.find(
      (item) => item.product.toString() === productId
    );

    if (existingItem) {
      const newQuantity = existingItem.quantity + quantity;

      if (!validateQuantity(newQuantity)) {
        return res.status(400).json({
          success: false,
          message: "Cart item quantity cannot exceed 99.",
        });
      }

      if (newQuantity > product.stock) {
        return res.status(400).json({
          success: false,
          message: "Requested quantity exceeds available stock.",
        });
      }

      existingItem.quantity = newQuantity;
    } else {
      if (cart.items.length >= 50) {
        return res.status(400).json({
          success: false,
          message: "A cart cannot contain more than 50 products.",
        });
      }

      cart.items.push({
        product: product._id,
        quantity,
      });
    }

    await cart.save();
    await cart.populate(populatedItems);

    return res.status(200).json({
      success: true,
      message: "Product added to cart.",
      cart,
    });
  } catch (error) {
    return next(error);
  }
}

async function updateItemQuantity(req, res, next) {
  try {
    const { productId } = req.params;
    const { quantity } = req.body || {};

    if (!isValidProductId(productId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID.",
      });
    }

    if (!validateQuantity(quantity)) {
      return res.status(400).json({
        success: false,
        message: "Quantity must be a whole number between 1 and 99.",
      });
    }

    const cart = await Cart.findOne({
      user: req.user.id,
    });

    if (!cart) {
      return res.status(404).json({
        success: false,
        message: "Cart not found.",
      });
    }

    const item = cart.items.find(
      (entry) => entry.product.toString() === productId
    );

    if (!item) {
      return res.status(404).json({
        success: false,
        message: "Cart item not found.",
      });
    }

    const product = await Product.findOne({
      _id: productId,
      isActive: true,
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product is no longer available.",
      });
    }

    if (quantity > product.stock) {
      return res.status(400).json({
        success: false,
        message: "Requested quantity exceeds available stock.",
      });
    }

    item.quantity = quantity;

    await cart.save();
    await cart.populate(populatedItems);

    return res.status(200).json({
      success: true,
      message: "Cart quantity updated.",
      cart,
    });
  } catch (error) {
    return next(error);
  }
}

async function removeItem(req, res, next) {
  try {
    const { productId } = req.params;

    if (!isValidProductId(productId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID.",
      });
    }

    const cart = await Cart.findOne({
      user: req.user.id,
    });

    if (!cart) {
      return res.status(404).json({
        success: false,
        message: "Cart not found.",
      });
    }

    const originalLength = cart.items.length;

    cart.items = cart.items.filter(
      (item) => item.product.toString() !== productId
    );

    if (cart.items.length === originalLength) {
      return res.status(404).json({
        success: false,
        message: "Cart item not found.",
      });
    }

    await cart.save();
    await cart.populate(populatedItems);

    return res.status(200).json({
      success: true,
      message: "Product removed from cart.",
      cart,
    });
  } catch (error) {
    return next(error);
  }
}

async function clearCart(req, res, next) {
  try {
    const cart = await Cart.findOne({
      user: req.user.id,
    });

    if (!cart) {
      return res.status(200).json({
        success: true,
        message: "Cart is already empty.",
        cart: { items: [] },
      });
    }

    cart.items = [];

    await cart.save();

    return res.status(200).json({
      success: true,
      message: "Cart cleared.",
      cart,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getCart,
  addItem,
  updateItemQuantity,
  removeItem,
  clearCart,
};
