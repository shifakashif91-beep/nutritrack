const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const aiController = require('../controllers/aiController');

const router = express.Router();

router.use(protect);

router.get('/status', aiController.getStatus);
router.get('/conversations', aiController.listConversations);
router.get('/conversations/:id', aiController.getConversation);
router.post('/chat', aiController.sendMessage);
router.post('/analyze-photo', aiController.analyzeMealPhoto);
router.post('/conversations/:id/confirm', aiController.confirmPendingAction);
router.post('/conversations/:id/cancel', aiController.cancelPendingAction);
router.delete('/conversations/:id', aiController.deleteConversation);

module.exports = router;
