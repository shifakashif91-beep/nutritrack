const mongoose = require('mongoose');

const waterEntrySchema = new mongoose.Schema(
  {
    amountMl: { type: Number, required: true, min: 1, max: 10000 },
    note: { type: String, trim: true, default: '' },
    loggedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const waterLogSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    date: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'Date must use YYYY-MM-DD format'],
    },
    targetMl: {
      type: Number,
      default: 2500,
      min: 100,
    },
    entries: {
      type: [waterEntrySchema],
      default: [],
    },
    totalAmountMl: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { timestamps: true }
);

waterLogSchema.index({ owner: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('WaterLog', waterLogSchema);
