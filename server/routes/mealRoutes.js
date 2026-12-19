const express = require('express');
const router = express.Router();
const mealController = require('../controllers/mealController');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);
router.get('/', mealController.getMeals);
router.post('/copy-day', mealController.copyDayMeals);
router.get('/:id', mealController.getMealById);
router.post('/', mealController.createMeal);
router.put('/:id', mealController.updateMeal);
router.delete('/:id', mealController.deleteMeal);
router.post('/:id/duplicate', mealController.duplicateMeal);
router.post('/:id/photo', mealController.uploadMealPhoto);
router.get('/:id/photo', mealController.getMealPhoto);
router.delete('/:id/photo', mealController.deleteMealPhoto);

module.exports = router;
