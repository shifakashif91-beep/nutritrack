const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { protect, requireAdmin } = require('../middleware/authMiddleware');

router.use(protect, requireAdmin);
router.get('/users', adminController.getAllUsers);
router.get('/foods', adminController.getAllFoods);
router.post('/foods', adminController.createAdminFood);
router.put('/foods/:id', adminController.updateAdminFood);
router.delete('/foods/:id', adminController.deleteAdminFood);
router.post('/categories', adminController.createCategory);
router.delete('/categories/:id', adminController.deleteCategory);

module.exports = router;
