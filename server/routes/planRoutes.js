const express = require('express');
const router = express.Router();
const planController = require('../controllers/planController');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);
router.get('/', planController.getPlans);
router.post('/', planController.createOrAddPlan);
router.put('/:id', planController.updatePlan);
router.delete('/:id', planController.deletePlan);
router.post('/:id/log/:itemId', planController.movePlanToDailyLog);

module.exports = router;
