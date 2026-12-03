const express = require('express');
const router = express.Router();
const waterController = require('../controllers/waterController');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);
router.get('/', waterController.getWaterLogs);
router.post('/', waterController.addWaterIntake);
router.put('/:id', waterController.updateWaterLog);
router.delete('/:id', waterController.deleteWaterLog);

module.exports = router;
