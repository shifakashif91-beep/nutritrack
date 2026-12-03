const express = require('express');
const router = express.Router();
const shoppingListController = require('../controllers/shoppingListController');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);
router.get('/', shoppingListController.getShoppingLists);
router.post('/', shoppingListController.createShoppingList);
router.post('/from-recipes', shoppingListController.generateFromRecipes);
router.put('/:id', shoppingListController.updateShoppingList);
router.delete('/:id', shoppingListController.deleteShoppingList);

module.exports = router;
