const mongoose = require('mongoose');

const supportFeedbackSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['bug', 'suggestion', 'feedback'],
      required: true,
      default: 'feedback',
    },
    subject: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
    platform: {
      type: String,
      default: 'mobile',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('SupportFeedback', supportFeedbackSchema);
