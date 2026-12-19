const Notification = require('../models/Notification');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

exports.getNotifications = asyncHandler(async (req, res) => {
  const notifications = await Notification.find({ owner: req.user._id })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();
  const unreadCount = notifications.filter((n) => !n.read).length;

  res.json({
    success: true,
    unreadCount,
    notifications,
    preferences: req.user.notificationSettings || {},
  });
});

exports.updateNotificationPreferences = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  const incoming = req.body || {};

  const boolKeys = [
    'waterEnabled',
    'mealEnabled',
    'goalProgressEnabled',
    'dailySummaryEnabled',
    'weeklySummaryEnabled',
    'achievementsEnabled',
    'dailyCheckInEnabled',
  ];
  for (const k of boolKeys) {
    if (incoming[k] !== undefined) user.notificationSettings[k] = Boolean(incoming[k]);
  }
  if (incoming.waterIntervalMinutes !== undefined) {
    const mins = Number(incoming.waterIntervalMinutes);
    if (!Number.isFinite(mins) || mins < 30 || mins > 480) {
      throw new AppError('Water interval must be between 30 and 480 minutes.', 400, 'VALIDATION_ERROR');
    }
    user.notificationSettings.waterIntervalMinutes = Math.round(mins);
  }
  if (incoming.mealTimes && typeof incoming.mealTimes === 'object') {
    for (const slot of ['breakfast', 'lunch', 'dinner']) {
      if (typeof incoming.mealTimes[slot] === 'string' && /^\d{2}:\d{2}$/.test(incoming.mealTimes[slot])) {
        user.notificationSettings.mealTimes[slot] = incoming.mealTimes[slot];
      }
    }
  }
  if (typeof incoming.dailyCheckInTime === 'string' && /^\d{2}:\d{2}$/.test(incoming.dailyCheckInTime)) {
    user.notificationSettings.dailyCheckInTime = incoming.dailyCheckInTime;
  }

  await user.save();
  res.json({ success: true, preferences: user.notificationSettings, user: user.toSafeJSON() });
});

exports.registerPushToken = asyncHandler(async (req, res) => {
  const token = String(req.body?.token || '').trim();
  if (!token) {
    throw new AppError('Push token is required.', 400, 'VALIDATION_ERROR');
  }
  await User.updateOne({ _id: req.user._id }, { $addToSet: { pushTokens: token } });
  res.json({ success: true, message: 'Push token registered.' });
});

exports.createInAppNotification = asyncHandler(async (req, res) => {
  const { category = 'account', title, body, route = '/(tabs)', dedupeKey = null } = req.body || {};
  if (!title || !body) {
    throw new AppError('Title and body are required.', 400, 'VALIDATION_ERROR');
  }

  // Respect user notification category preferences
  const settings = req.user.notificationSettings || {};
  const categoryMap = {
    water: 'waterEnabled',
    meal: 'mealEnabled',
    goal_progress: 'goalProgressEnabled',
    daily_summary: 'dailySummaryEnabled',
    weekly_summary: 'weeklySummaryEnabled',
    achievement: 'achievementsEnabled',
    daily_check_in: 'dailyCheckInEnabled',
  };
  const settingKey = categoryMap[category];
  if (settingKey && settings[settingKey] === false) {
    return res.json({ success: true, skipped: true, reason: 'Category disabled by user.' });
  }

  if (dedupeKey) {
    const existing = await Notification.findOne({ owner: req.user._id, dedupeKey }).lean();
    if (existing) return res.json({ success: true, deduplicated: true, notification: existing });
  }

  const notification = await Notification.create({
    owner: req.user._id,
    category,
    title: String(title).trim(),
    body: String(body).trim(),
    route,
    dedupeKey,
  });

  res.status(201).json({ success: true, notification });
});

exports.markRead = asyncHandler(async (req, res) => {
  const notification = await Notification.findById(req.params.id);
  if (!notification) throw new AppError('Notification not found.', 404, 'NOT_FOUND');
  if (String(notification.owner) !== String(req.user._id)) {
    throw new AppError('You do not have permission to access this notification.', 403, 'FORBIDDEN');
  }
  notification.read = true;
  await notification.save();
  res.json({ success: true, notification });
});

exports.markAllRead = asyncHandler(async (req, res) => {
  await Notification.updateMany({ owner: req.user._id, read: false }, { $set: { read: true } });
  res.json({ success: true, message: 'All notifications marked as read.' });
});
