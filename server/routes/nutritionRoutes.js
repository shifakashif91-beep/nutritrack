const express = require('express');
const router = express.Router();
const nutritionController = require('../controllers/nutritionController');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);
router.get('/search', nutritionController.searchNutrition);
router.post('/calculate', nutritionController.calculateNutrition);
router.get('/daily', nutritionController.getDailyNutrition);
router.get('/weekly', nutritionController.getWeeklyNutrition);
router.get('/monthly', nutritionController.getMonthlyNutrition);
router.get('/export', nutritionController.exportNutritionCSV);

module.exports = router;
