const express = require('express');
const router = express.Router();
const insightsController = require('../controllers/insightsController');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);
router.get('/dashboard', insightsController.getDashboardInsights);
router.get('/weekly-report', insightsController.getWeeklyReport);
router.get('/monthly-report', insightsController.getMonthlyReport);

module.exports = router;
