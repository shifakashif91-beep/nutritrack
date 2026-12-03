const express = require('express');
const router = express.Router();
const mealController = require('../controllers/mealController');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);
router.get('/', mealController.getMeals);
router.get('/:id', mealController.getMealById);
router.post('/', mealController.createMeal);
router.put('/:id', mealController.updateMeal);
router.delete('/:id', mealController.deleteMeal);
router.post('/:id/duplicate', mealController.duplicateMeal);

module.exports = router;
