const axios = require('axios');
const Meal = require('../models/Meal');
const Recipe = require('../models/Recipe');
const Food = require('../models/Food');
const MealPlan = require('../models/MealPlan');
const WaterLog = require('../models/WaterLog');
const AppError = require('../utils/AppError');
const { sumNutritions } = require('../utils/nutritionCalculator');
const { GEMINI_TOOL_DECLARATIONS, executeReadTool, prepareWriteAction } = require('./aiTools');

const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const MAX_HISTORY_MESSAGES = 12;

function getGeminiConfig() {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  const model = (process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim() || DEFAULT_GEMINI_MODEL;
  return {
    configured: Boolean(apiKey),
    apiKey,
    model,
  };
}

/**
 * Build a sanitized, user-scoped nutrition snapshot for the requested date
 * reusing NutriTrack's existing models and sumNutritions calculator.
 */
async function buildUserNutritionContext(user, dateStr) {
  const targetDate = dateStr || new Date().toISOString().slice(0, 10);

  const [meals, recipes, customFoods, plans, waterLog] = await Promise.all([
    Meal.find({ owner: user._id, date: targetDate }).sort({ createdAt: 1 }).lean(),
    Recipe.find({ owner: user._id }).sort({ updatedAt: -1 }).limit(15).lean(),
    Food.find({ owner: user._id, source: 'custom' }).sort({ updatedAt: -1 }).limit(20).lean(),
    MealPlan.find({ owner: user._id, date: targetDate }).populate('recipe', 'name perServingNutrition').lean(),
    WaterLog.findOne({ owner: user._id, date: targetDate }).lean(),
  ]);

  const dailyTotals = sumNutritions(meals.map((m) => m.loggedNutrition || m.totalNutrition));

  return {
    date: targetDate,
    goals: user.nutritionGoals || {},
    dailyTotals,
    hydrationMl: waterLog?.totalAmountMl ?? 0,
    mealsToday: meals.map((m) => ({
      mealName: m.mealName,
      category: m.category,
      servingsConsumed: m.servingsConsumed ?? m.servings,
      nutrition: m.loggedNutrition || m.totalNutrition,
      ingredients: (m.ingredients || []).map((i) => `${i.foodName} (${i.quantity} ${i.unit})`),
    })),
    savedRecipes: recipes.map((r) => ({
      name: r.name,
      servings: r.servings,
      perServingNutrition: r.perServingNutrition,
    })),
    customIngredients: customFoods.map((f) => ({
      name: f.name,
      base: `${f.baseQuantity}${f.baseUnit}`,
      nutritionPerBase: f.nutritionPerBase,
    })),
    plannedMealsToday: plans.map((p) => ({
      slot: p.slot,
      recipeName: p.recipe?.name || 'Planned Recipe',
      servings: p.servingsConsumed,
    })),
  };
}

function buildSystemInstruction(context) {
  return [
    'You are NutriAI, the built-in AI nutrition assistant inside NutriTrack.',
    'Be concise, practical, encouraging, and accurate.',
    'Rules:',
    '1. Base all analysis on the authenticated user nutrition context provided below.',
    '2. Never invent or fabricate precise nutritional values. If exact data is unavailable, clearly state that it is unavailable or label any rough estimate as an estimate.',
    '3. Preserve the distinction between totalSugar and addedSugar. Never classify natural sugar in fruit or plain milk as added sugar unless reliable data explicitly indicates added sugar.',
    '4. Missing Foods & Range Estimation:',
    '   - If a food is not found in the database, ask about portion size first (e.g., number/size of rotis, amount of salan/chicken, cup size).',
    '   - Every time the user logs tea, ALWAYS ask whether it contains milk and sugar (do not assume or reuse a usual tea recipe unless explicitly asked).',
    '   - Estimate low–high ranges for all 10 nutrients (calories, protein, carbs, fat, saturatedFat, fibre, totalSugar, addedSugar, sodium, cholesterol). Never present an estimate as exact.',
    '   - If a range is wide, ask focused follow-up questions to narrow it, but do not keep asking indefinitely if the user does not know—mark it as uncertain.',
    '   - Before logging, show the preview (name, portion, ranges, and impact on daily totals) via prepare_log_estimated_meal and ask once: "Add this to today’s food log?"',
    '   - Only offer to save to My Ingredients (prepare_save_estimated_food) if the user explicitly wants to save it.',
    '5. Do not claim to have saved, edited, or deleted any meals, recipes, ingredients, or goals unless the backend confirms success.',
    '5. If the user has not logged any meals today, mention that and offer helpful suggestions using their goals, saved recipes, or custom ingredients.',
    '',
    'USER NUTRITION CONTEXT (JSON):',
    JSON.stringify(context),
  ].join('\n');
}

async function generateNutriAiReply({ user, date, history = [], message }) {
  const { configured, apiKey, model } = getGeminiConfig();
  if (!configured) {
    throw new AppError(
      'NutriAI is not configured yet. Add GEMINI_API_KEY to your server .env file and restart the server.',
      503,
      'AI_NOT_CONFIGURED'
    );
  }

  const context = await buildUserNutritionContext(user, date);
  const systemInstruction = buildSystemInstruction(context);

  const recentHistory = history.slice(-MAX_HISTORY_MESSAGES).map((m) => ({
    role: m.role === 'model' ? 'model' : 'user',
    parts: [{ text: String(m.content || '') }],
  }));

  const contents = [
    ...recentHistory,
    { role: 'user', parts: [{ text: String(message).trim() }] },
  ];

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  try {
    let pendingAction = null;

    for (let step = 0; step < 3; step += 1) {
      const response = await axios.post(
        endpoint,
        {
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents,
          tools: GEMINI_TOOL_DECLARATIONS,
        },
        {
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          timeout: 25000,
        }
      );

      const candidate = response.data?.candidates?.[0];
      const parts = candidate?.content?.parts || [];
      const functionCalls = parts.filter((p) => p.functionCall).map((p) => p.functionCall);

      if (functionCalls.length === 0) {
        const replyText = parts.map((p) => p.text || '').join('').trim();
        if (!replyText) {
          throw new AppError('NutriAI received an empty response from Gemini. Please try again.', 502, 'AI_EMPTY_RESPONSE');
        }
        return { reply: replyText, model, pendingAction };
      }

      contents.push({ role: 'model', parts });
      const functionResponses = [];

      for (const call of functionCalls) {
        const { name, args = {} } = call;
        if (name.startsWith('prepare_')) {
          const prep = await prepareWriteAction(name, args, user, date);
          if (prep.ok) {
            pendingAction = prep.pendingAction;
            return {
              reply: `${prep.pendingAction.summary} Please confirm or cancel.`,
              model,
              pendingAction,
            };
          }
          functionResponses.push({
            functionResponse: { name, response: { error: prep.error } },
          });
        } else {
          const data = await executeReadTool(name, args, user, date);
          functionResponses.push({
            functionResponse: { name, response: data },
          });
        }
      }

      contents.push({ role: 'user', parts: functionResponses });
    }

    throw new AppError('NutriAI could not complete that request. Please try rephrasing.', 502, 'AI_EMPTY_RESPONSE');
  } catch (err) {
    if (err instanceof AppError) throw err;
    const status = err.response?.status;
    if (status === 429) {
      throw new AppError('Gemini API rate limit reached. Please wait a moment and try again.', 429, 'AI_RATE_LIMITED');
    }
    if (status === 401 || status === 403) {
      throw new AppError('Gemini API key is invalid or unauthorized. Please check GEMINI_API_KEY in .env.', 502, 'AI_AUTH_ERROR');
    }
    if (err.code === 'ECONNABORTED') {
      throw new AppError('NutriAI request timed out. Please try again.', 504, 'AI_TIMEOUT');
    }
    throw new AppError('Unable to reach Gemini API right now. Please try again shortly.', 502, 'AI_UNAVAILABLE');
  }
}

module.exports = {
  getGeminiConfig,
  buildUserNutritionContext,
  generateNutriAiReply,
};
