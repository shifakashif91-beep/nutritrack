const mongoose = require('mongoose');

const shoppingItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    foodId: { type: mongoose.Schema.Types.ObjectId, ref: 'Food', default: null },
    quantity: { type: Number, default: 1, min: 0 },
    unit: { type: String, default: 'g', trim: true },
    category: { type: String, default: 'Other', trim: true },
    purchased: { type: Boolean, default: false },
    notes: { type: String, default: '', trim: true },
  },
  { _id: true }
);

const shoppingListSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'List name is required'],
      trim: true,
      maxlength: 120,
    },
    items: {
      type: [shoppingItemSchema],
      default: [],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ShoppingList', shoppingListSchema);
