const express = require('express');
const router = express.Router();
const weightController = require('../controllers/weightController');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);
router.get('/', weightController.getWeightLogs);
router.post('/', weightController.addWeightLog);
router.put('/:id', weightController.updateWeightLog);
router.delete('/:id', weightController.deleteWeightLog);

module.exports = router;
