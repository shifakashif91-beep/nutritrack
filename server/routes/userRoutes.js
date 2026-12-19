const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);
router.get('/profile', userController.getProfile);
router.put('/profile', userController.updateProfile);
router.put('/goals', userController.updateGoals);
router.put('/preferences', userController.updatePreferences);
router.post('/recommend-goals', userController.recommendGoals);
router.get('/export-data', userController.exportPersonalData);
router.delete('/account', userController.deleteAccount);
router.post('/support', userController.submitSupportFeedback);

module.exports = router;
