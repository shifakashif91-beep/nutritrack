const express = require('express');
const router = express.Router();
const notificationController = require('../controllers/notificationController');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);
router.get('/', notificationController.getNotifications);
router.put('/preferences', notificationController.updateNotificationPreferences);
router.post('/push-token', notificationController.registerPushToken);
router.post('/', notificationController.createInAppNotification);
router.put('/read-all', notificationController.markAllRead);
router.put('/:id/read', notificationController.markRead);

module.exports = router;
