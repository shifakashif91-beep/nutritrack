const mongoose = require('mongoose');

const weightLogSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    date: {
      type: String,
      required: [true, 'Date is required (YYYY-MM-DD)'],
      match: [/^\d{4}-\d{2}-\d{2}$/, 'Date must use YYYY-MM-DD format'],
    },
    weightKg: {
      type: Number,
      required: [true, 'Weight in kg is required'],
      min: [20, 'Weight must be at least 20 kg'],
      max: [400, 'Weight cannot exceed 400 kg'],
    },
    note: {
      type: String,
      trim: true,
      maxlength: 250,
      default: '',
    },
  },
  { timestamps: true }
);

weightLogSchema.index({ owner: 1, date: -1 });

module.exports = mongoose.model('WeightLog', weightLogSchema);
