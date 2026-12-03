const WaterLog = require('../models/WaterLog');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { isValidDateStr } = require('../validators/schemas');

const todayISO = () => new Date().toISOString().slice(0, 10);

exports.getWaterLogs = asyncHandler(async (req, res) => {
  const date = isValidDateStr(req.query.date) ? req.query.date : todayISO();
  const todayLog = await WaterLog.findOne({ owner: req.user._id, date }).lean();
  const recentLogs = await WaterLog.find({ owner: req.user._id })
    .sort({ date: -1 })
    .limit(14)
    .lean();

  const defaultTarget = req.user.nutritionGoals?.waterMl || 2500;

  res.json({
    success: true,
    date,
    currentLog: todayLog || {
      date,
      targetMl: defaultTarget,
      entries: [],
      totalAmountMl: 0,
    },
    recentLogs,
  });
});

exports.addWaterIntake = asyncHandler(async (req, res) => {
  const date = isValidDateStr(req.body.date) ? req.body.date : todayISO();
  const amountMl = Number(req.body.amountMl);
  if (!Number.isFinite(amountMl) || amountMl <= 0 || amountMl > 10000) {
    throw new AppError('Water amount must be between 1 and 10,000 ml.', 400, 'VALIDATION_ERROR');
  }

  let log = await WaterLog.findOne({ owner: req.user._id, date });
  if (!log) {
    log = new WaterLog({
      owner: req.user._id,
      date,
      targetMl: req.user.nutritionGoals?.waterMl || 2500,
      entries: [],
      totalAmountMl: 0,
    });
  }

  log.entries.push({ amountMl, note: String(req.body.note || '').trim() });
  log.totalAmountMl = log.entries.reduce((acc, e) => acc + e.amountMl, 0);
  await log.save();

  res.status(201).json({ success: true, log });
});

exports.updateWaterLog = asyncHandler(async (req, res) => {
  const log = await WaterLog.findById(req.params.id);
  if (!log) throw new AppError('Water log not found.', 404, 'NOT_FOUND');
  if (String(log.owner) !== String(req.user._id)) {
    throw new AppError('You do not have permission to edit this water log.', 403, 'FORBIDDEN');
  }

  if (req.body.targetMl !== undefined) {
    const target = Number(req.body.targetMl);
    if (!Number.isFinite(target) || target < 100) {
      throw new AppError('Water target must be at least 100 ml.', 400, 'VALIDATION_ERROR');
    }
    log.targetMl = target;
  }

  if (req.body.removeEntryId) {
    log.entries.pull({ _id: req.body.removeEntryId });
    log.totalAmountMl = log.entries.reduce((acc, e) => acc + e.amountMl, 0);
  }

  await log.save();
  res.json({ success: true, log });
});

exports.deleteWaterLog = asyncHandler(async (req, res) => {
  const log = await WaterLog.findById(req.params.id);
  if (!log) throw new AppError('Water log not found.', 404, 'NOT_FOUND');
  if (String(log.owner) !== String(req.user._id)) {
    throw new AppError('You do not have permission to delete this water log.', 403, 'FORBIDDEN');
  }

  await log.deleteOne();
  res.json({ success: true, message: 'Water log deleted.' });
});
