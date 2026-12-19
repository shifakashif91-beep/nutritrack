const express = require('express');
const router = express.Router();
const foodController = require('../controllers/foodController');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);
router.get('/search', foodController.searchFoods);
router.get('/categories', foodController.getCategories);
router.get('/barcode/:code', foodController.lookupBarcode);
router.post('/cache-external', foodController.cacheExternal);
router.get('/', foodController.getFoods);
router.get('/:id', foodController.getFoodById);
router.post('/', foodController.createFood);
router.put('/:id', foodController.updateFood);
router.delete('/:id', foodController.deleteFood);

module.exports = router;
