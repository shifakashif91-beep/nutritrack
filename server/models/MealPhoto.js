const mongoose = require('mongoose');

const mealPhotoSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    meal: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Meal',
      required: true,
      unique: true,
    },
    mimeType: {
      type: String,
      enum: ['image/jpeg', 'image/png', 'image/webp'],
      required: true,
      default: 'image/jpeg',
    },
    dataBase64: {
      type: String,
      required: true,
    },
    sizeBytes: {
      type: Number,
      required: true,
      max: [3 * 1024 * 1024, 'Photo cannot exceed 3 MB'],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('MealPhoto', mealPhotoSchema);
