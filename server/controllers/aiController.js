const AiConversation = require('../models/AiConversation');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { isValidDateStr } = require('../validators/schemas');
const { getGeminiConfig, generateNutriAiReply, analyzeMealPhotoWithGemini } = require('../services/aiService');
const { executeConfirmedAction } = require('../services/aiTools');

const MAX_MESSAGE_LENGTH = 2000;
const CONFIRM_WORDS = new Set(['yes', 'y', 'confirm', 'ok', 'okay', 'sure', 'proceed', 'do it']);
const CANCEL_WORDS = new Set(['no', 'n', 'cancel', 'decline', 'stop', 'nevermind', "don't", 'dont', 'nope']);

async function runConfirmedActionForConversation(conversation, user, userMessage = null) {
  const actionToRun = conversation.pendingAction;
  conversation.pendingAction = null;
  if (userMessage) {
    conversation.messages.push({ role: 'user', content: userMessage });
  }

  try {
    const result = await executeConfirmedAction(actionToRun, user);
    conversation.messages.push({ role: 'model', content: result.message });
    conversation.lastActivityAt = new Date();
    await conversation.save();
    return { ok: true, result };
  } catch (err) {
    const failureMsg = `Action failed: ${err.message || 'Unable to complete action.'} No changes were made.`;
    conversation.messages.push({ role: 'model', content: failureMsg });
    conversation.lastActivityAt = new Date();
    await conversation.save();
    throw err;
  }
}

exports.getStatus = asyncHandler(async (req, res) => {
  const { configured, model } = getGeminiConfig();
  res.json({ success: true, configured, model });
});

exports.listConversations = asyncHandler(async (req, res) => {
  const conversations = await AiConversation.find({ owner: req.user._id })
    .select('title lastActivityAt createdAt updatedAt')
    .sort({ lastActivityAt: -1 })
    .limit(30)
    .lean();

  res.json({ success: true, conversations });
});

exports.getConversation = asyncHandler(async (req, res) => {
  const conversation = await AiConversation.findById(req.params.id).lean();
  if (!conversation) {
    throw new AppError('Conversation not found.', 404, 'NOT_FOUND');
  }
  if (String(conversation.owner) !== String(req.user._id)) {
    throw new AppError('You do not have permission to view this conversation.', 403, 'FORBIDDEN');
  }

  res.json({ success: true, conversation });
});

exports.sendMessage = asyncHandler(async (req, res) => {
  const rawMessage = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  if (!rawMessage) {
    throw new AppError('Please enter a message for NutriAI.', 400, 'VALIDATION_ERROR');
  }
  if (rawMessage.length > MAX_MESSAGE_LENGTH) {
    throw new AppError(`Message cannot exceed ${MAX_MESSAGE_LENGTH} characters.`, 400, 'VALIDATION_ERROR');
  }

  const date = isValidDateStr(req.body?.date) ? req.body.date : new Date().toISOString().slice(0, 10);
  const conversationId = req.body?.conversationId || null;

  let conversation = null;
  if (conversationId) {
    conversation = await AiConversation.findById(conversationId);
    if (!conversation) {
      throw new AppError('Conversation not found.', 404, 'NOT_FOUND');
    }
    if (String(conversation.owner) !== String(req.user._id)) {
      throw new AppError('You do not have permission to access this conversation.', 403, 'FORBIDDEN');
    }
  }

  const normalized = rawMessage.toLowerCase().replace(/[.!?]+$/, '').trim();
  if (conversation && conversation.pendingAction) {
    if (CONFIRM_WORDS.has(normalized)) {
      const { result } = await runConfirmedActionForConversation(conversation, req.user, rawMessage);
      return res.json({ success: true, executed: true, result, conversation });
    }
    if (CANCEL_WORDS.has(normalized)) {
      conversation.pendingAction = null;
      conversation.messages.push({ role: 'user', content: rawMessage });
      conversation.messages.push({ role: 'model', content: 'Action cancelled. No changes were made.' });
      conversation.lastActivityAt = new Date();
      await conversation.save();
      return res.json({ success: true, cancelled: true, conversation });
    }
    // Unclear reply: keep pendingAction and ask a brief follow-up
    const followUp = `Please reply "yes" to confirm (${conversation.pendingAction.summary}) or "no" to cancel.`;
    conversation.messages.push({ role: 'user', content: rawMessage });
    conversation.messages.push({ role: 'model', content: followUp });
    conversation.lastActivityAt = new Date();
    await conversation.save();
    return res.json({ success: true, needsClarification: true, conversation });
  }

  const history = conversation ? conversation.messages : [];
  const { reply, model, pendingAction } = await generateNutriAiReply({
    user: req.user,
    date,
    history,
    message: rawMessage,
  });

  if (!conversation) {
    const title = rawMessage.length > 60 ? `${rawMessage.slice(0, 57)}...` : rawMessage;
    conversation = await AiConversation.create({
      owner: req.user._id,
      title,
      messages: [
        { role: 'user', content: rawMessage },
        { role: 'model', content: reply },
      ],
      pendingAction: pendingAction || null,
      lastActivityAt: new Date(),
    });
  } else {
    conversation.messages.push({ role: 'user', content: rawMessage });
    conversation.messages.push({ role: 'model', content: reply });
    conversation.pendingAction = pendingAction || null;
    conversation.lastActivityAt = new Date();
    await conversation.save();
  }

  res.json({
    success: true,
    model,
    conversation,
  });
});

exports.confirmPendingAction = asyncHandler(async (req, res) => {
  const conversation = await AiConversation.findById(req.params.id);
  if (!conversation) {
    throw new AppError('Conversation not found.', 404, 'NOT_FOUND');
  }
  if (String(conversation.owner) !== String(req.user._id)) {
    throw new AppError('You do not have permission to access this conversation.', 403, 'FORBIDDEN');
  }
  if (!conversation.pendingAction) {
    throw new AppError('No pending action to confirm.', 400, 'NO_PENDING_ACTION');
  }

  const { result } = await runConfirmedActionForConversation(conversation, req.user);
  res.json({ success: true, executed: true, result, conversation });
});

exports.cancelPendingAction = asyncHandler(async (req, res) => {
  const conversation = await AiConversation.findById(req.params.id);
  if (!conversation) {
    throw new AppError('Conversation not found.', 404, 'NOT_FOUND');
  }
  if (String(conversation.owner) !== String(req.user._id)) {
    throw new AppError('You do not have permission to access this conversation.', 403, 'FORBIDDEN');
  }
  if (!conversation.pendingAction) {
    throw new AppError('No pending action to cancel.', 400, 'NO_PENDING_ACTION');
  }

  conversation.pendingAction = null;
  conversation.messages.push({ role: 'model', content: 'Action cancelled. No changes were made.' });
  conversation.lastActivityAt = new Date();
  await conversation.save();

  res.json({ success: true, cancelled: true, conversation });
});

exports.deleteConversation = asyncHandler(async (req, res) => {
  const conversation = await AiConversation.findById(req.params.id);
  if (!conversation) {
    throw new AppError('Conversation not found.', 404, 'NOT_FOUND');
  }
  if (String(conversation.owner) !== String(req.user._id)) {
    throw new AppError('You do not have permission to delete this conversation.', 403, 'FORBIDDEN');
  }

  await conversation.deleteOne();
  res.json({ success: true, message: 'Conversation deleted.' });
});

exports.analyzeMealPhoto = asyncHandler(async (req, res) => {
  const { mimeType = 'image/jpeg', imageBase64, notes = '' } = req.body || {};
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(mimeType)) {
    throw new AppError('Unsupported image format. Use JPEG, PNG, or WebP.', 400, 'VALIDATION_ERROR');
  }
  const { analysis, model } = await analyzeMealPhotoWithGemini({
    user: req.user,
    mimeType,
    imageBase64,
    notes,
  });

  res.json({ success: true, model, analysis });
});
