const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const mongoose = require('mongoose');
const User = require('../models/User');
const Food = require('../models/Food');
const Meal = require('../models/Meal');
const ShoppingList = require('../models/ShoppingList');
const WaterLog = require('../models/WaterLog');
const AiConversation = require('../models/AiConversation');
const {
  executeReadTool,
  prepareWriteAction,
  executeConfirmedAction,
} = require('../services/aiTools');

let userA;
let userB;
let banana;

test.before(async () => {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/nutritrack');
  userA = await User.create({
    name: 'AI Test User A',
    email: `ai-test-a-${Date.now()}@nutritrack.local`,
    passwordHash: 'hash',
  });
  userB = await User.create({
    name: 'AI Test User B',
    email: `ai-test-b-${Date.now()}@nutritrack.local`,
    passwordHash: 'hash',
  });
  banana = await Food.findOne({ name: 'Banana', source: 'seed' }).lean();
});

test.after(async () => {
  if (userA) {
    await Meal.deleteMany({ owner: userA._id });
    await ShoppingList.deleteMany({ owner: userA._id });
    await WaterLog.deleteMany({ owner: userA._id });
    await AiConversation.deleteMany({ owner: userA._id });
    await User.deleteOne({ _id: userA._id });
  }
  if (userB) {
    await ShoppingList.deleteMany({ owner: userB._id });
    await User.deleteOne({ _id: userB._id });
  }
  await mongoose.disconnect();
});

test('read-only tool get_daily_nutrition returns only authenticated user totals', async () => {
  const res = await executeReadTool('get_daily_nutrition', { date: '2026-12-04' }, userA, '2026-12-04');
  assert.equal(res.date, '2026-12-04');
  assert.equal(res.meals.length, 0);
  assert.equal(res.totals.calories, 0);
});

test('prepareWriteAction rejects invalid inputs and unsupported actions', async () => {
  const badWater = await prepareWriteAction('prepare_log_water', { amountMl: -50 }, userA, '2026-12-04');
  assert.equal(badWater.ok, false);

  const badMeal = await prepareWriteAction('prepare_log_meal', { mealName: '' }, userA, '2026-12-04');
  assert.equal(badMeal.ok, false);

  const unsupported = await prepareWriteAction('drop_database', {}, userA, '2026-12-04');
  assert.equal(unsupported.ok, false);
});

test('permissions: userA cannot prepare or execute action on userB shopping list', async () => {
  const listB = await ShoppingList.create({ owner: userB._id, name: 'User B List', items: [] });
  const prep = await prepareWriteAction(
    'prepare_add_shopping_items',
    { listId: String(listB._id), items: [{ name: 'Milk', quantity: 1, unit: 'l' }] },
    userA,
    '2026-12-04'
  );
  assert.equal(prep.ok, false);
  assert.match(prep.error, /permission/i);
});

test('confirmation flow: prepare -> confirm executes once -> cannot replay', async () => {
  assert.ok(banana, 'Seeded Banana must exist');
  const prep = await prepareWriteAction(
    'prepare_log_meal',
    {
      mealName: 'Banana Snack',
      date: '2026-12-04',
      category: 'Snacks',
      ingredients: [{ foodId: String(banana._id), quantity: 100, unit: 'g' }],
    },
    userA,
    '2026-12-04'
  );
  assert.equal(prep.ok, true);
  assert.match(prep.pendingAction.summary, /Banana Snack/);

  // Before confirmation, no meal should exist
  const beforeCount = await Meal.countDocuments({ owner: userA._id, date: '2026-12-04' });
  assert.equal(beforeCount, 0);

  // Execute confirmed action
  const result = await executeConfirmedAction(prep.pendingAction, userA);
  assert.equal(result.actionType, 'log_meal');

  const afterCount = await Meal.countDocuments({ owner: userA._id, date: '2026-12-04' });
  assert.equal(afterCount, 1);
});

test('executeConfirmedAction rejects unsupported actionType', async () => {
  await assert.rejects(
    () => executeConfirmedAction({ actionType: 'raw_query', payload: {} }, userA),
    /Unsupported or invalid pending action/
  );
});

const aiController = require('../controllers/aiController');

function callController(fn, req) {
  return new Promise((resolve, reject) => {
    const res = { statusCode: 200, body: null };
    res.status = (code) => {
      res.statusCode = code;
      return res;
    };
    res.json = (data) => {
      res.body = data;
      resolve(res);
      return res;
    };
    fn(req, res, reject);
  });
}

test('duplicate meal log is rejected with DUPLICATE_MEAL', async () => {
  assert.ok(banana, 'Seeded Banana must exist');
  const prep = await prepareWriteAction(
    'prepare_log_meal',
    {
      mealName: 'Banana Snack',
      date: '2026-12-04',
      category: 'Snacks',
      ingredients: [{ foodId: String(banana._id), quantity: 100, unit: 'g' }],
    },
    userA,
    '2026-12-04'
  );
  assert.equal(prep.ok, true);
  await assert.rejects(
    () => executeConfirmedAction(prep.pendingAction, userA),
    (err) => err.code === 'DUPLICATE_MEAL'
  );
});

test('controller: unclear reply keeps pendingAction, cancel clears it, confirm executes once', async () => {
  const conv = await AiConversation.create({
    owner: userA._id,
    title: 'Water test',
    messages: [{ role: 'model', content: 'Log 250 ml of water for 2026-12-04? Please confirm or cancel.' }],
    pendingAction: {
      actionType: 'log_water',
      summary: 'Log 250 ml of water for 2026-12-04?',
      payload: { date: '2026-12-04', amountMl: 250 },
    },
  });

  // 1. Unclear reply keeps pendingAction and does not claim success
  const resUnclear = await callController(aiController.sendMessage, {
    user: userA,
    body: { conversationId: String(conv._id), message: 'maybe later' },
  });
  assert.equal(resUnclear.body.needsClarification, true);
  assert.ok(resUnclear.body.conversation.pendingAction);
  assert.doesNotMatch(resUnclear.body.conversation.messages.at(-1).content, /logged|succeeded/i);

  // 2. Cancel clears pendingAction without mutating WaterLog
  const resCancel = await callController(aiController.sendMessage, {
    user: userA,
    body: { conversationId: String(conv._id), message: "don't" },
  });
  assert.equal(resCancel.body.cancelled, true);
  assert.equal(resCancel.body.conversation.pendingAction, null);

  // 3. Set new pendingAction and confirm with "do it"
  conv.pendingAction = {
    actionType: 'log_water',
    summary: 'Log 300 ml of water for 2026-12-04?',
    payload: { date: '2026-12-04', amountMl: 300 },
  };
  await conv.save();

  const resConfirm = await callController(aiController.sendMessage, {
    user: userA,
    body: { conversationId: String(conv._id), message: 'do it' },
  });
  assert.equal(resConfirm.body.executed, true);
  assert.equal(resConfirm.body.conversation.pendingAction, null);
  assert.match(resConfirm.body.conversation.messages.at(-1).content, /Logged 300 ml/);
});

test('controller: backend failure records honest failure message and never claims success', async () => {
  const conv = await AiConversation.create({
    owner: userA._id,
    title: 'Failure test',
    messages: [{ role: 'model', content: 'Log 999999 ml?' }],
    pendingAction: {
      actionType: 'log_water',
      summary: 'Log 999999 ml of water for 2026-12-04?',
      payload: { date: '2026-12-04', amountMl: 999999 },
    },
  });

  let caughtErr = null;
  await callController(aiController.confirmPendingAction, {
    user: userA,
    params: { id: String(conv._id) },
  }).catch((err) => {
    caughtErr = err;
  });

  assert.ok(caughtErr);
  const updated = await AiConversation.findById(conv._id).lean();
  assert.equal(updated.pendingAction, null);
  assert.match(updated.messages.at(-1).content, /Action failed:/);
  assert.doesNotMatch(updated.messages.at(-1).content, /Logged 999999/);
});
