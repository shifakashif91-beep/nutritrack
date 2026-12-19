const WeightLog = require('../models/WeightLog');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { isValidDateStr } = require('../validators/schemas');

exports.getWeightLogs = asyncHandler(async (req, res) => {
  const { startDate, endDate, limit = 90 } = req.query;
  const filter = { owner: req.user._id };
  if (isValidDateStr(startDate) && isValidDateStr(endDate)) {
    filter.date = { $gte: startDate, $lte: endDate };
  }

  const logs = await WeightLog.find(filter)
    .sort({ date: -1, createdAt: -1 })
    .limit(Math.min(Number(limit) || 90, 365))
    .lean();

  res.json({
    success: true,
    latest: logs[0] || null,
    logs,
  });
});

exports.addWeightLog = asyncHandler(async (req, res) => {
  const { date, weightKg, note = '' } = req.body || {};
  if (!isValidDateStr(date)) {
    throw new AppError('Valid date (YYYY-MM-DD) is required.', 400, 'VALIDATION_ERROR');
  }
  const w = Number(weightKg);
  if (!Number.isFinite(w) || w < 20 || w > 400) {
    throw new AppError('Weight must be between 20 and 400 kg.', 400, 'VALIDATION_ERROR');
  }

  const log = await WeightLog.create({
    owner: req.user._id,
    date,
    weightKg: Math.round(w * 10) / 10,
    note: String(note || '').trim(),
  });

  // Sync latest weight into user profile without altering nutritionGoals
  const latest = await WeightLog.findOne({ owner: req.user._id }).sort({ date: -1, createdAt: -1 }).lean();
  if (latest) {
    await User.updateOne({ _id: req.user._id }, { $set: { 'profile.weightKg': latest.weightKg } });
  }

  res.status(201).json({ success: true, log });
});

exports.updateWeightLog = asyncHandler(async (req, res) => {
  const log = await WeightLog.findById(req.params.id);
  if (!log) throw new AppError('Weight entry not found.', 404, 'NOT_FOUND');
  if (String(log.owner) !== String(req.user._id)) {
    throw new AppError('You do not have permission to edit this entry.', 403, 'FORBIDDEN');
  }

  if (req.body.date !== undefined) {
    if (!isValidDateStr(req.body.date)) {
      throw new AppError('Valid date (YYYY-MM-DD) is required.', 400, 'VALIDATION_ERROR');
    }
    log.date = req.body.date;
  }
  if (req.body.weightKg !== undefined) {
    const w = Number(req.body.weightKg);
    if (!Number.isFinite(w) || w < 20 || w > 400) {
      throw new AppError('Weight must be between 20 and 400 kg.', 400, 'VALIDATION_ERROR');
    }
    log.weightKg = Math.round(w * 10) / 10;
  }
  if (req.body.note !== undefined) {
    log.note = String(req.body.note || '').trim();
  }

  await log.save();
  res.json({ success: true, log });
});

exports.deleteWeightLog = asyncHandler(async (req, res) => {
  const log = await WeightLog.findById(req.params.id);
  if (!log) throw new AppError('Weight entry not found.', 404, 'NOT_FOUND');
  if (String(log.owner) !== String(req.user._id)) {
    throw new AppError('You do not have permission to delete this entry.', 403, 'FORBIDDEN');
  }

  await log.deleteOne();
  res.json({ success: true, message: 'Weight entry deleted.' });
});
