# NutriTrack — Full-Stack Nutrition Tracking & AI Assistant

**Know What's on Your Plate.**

NutriTrack is a full-stack, ingredient-based nutrition tracking web application built with **React, Vite, Tailwind CSS, Node.js, Express, and MongoDB**. It enables users to build meals ingredient-by-ingredient with flexible unit conversions, compute authoritative server-side nutrition across 10 key nutrients, distinguish **total sugar** from **added sugar**, search multiple live nutrition APIs alongside **2,415+ locally stored offline foods**, and interact with **NutriAI** (powered by Google Gemini) for nutrition insights, range-based estimation of missing foods, and confirmation-gated meal logging.

---

## Table of Contents
1. [Key Features](#key-features)
2. [Technology Stack](#technology-stack)
3. [Project Structure](#project-structure)
4. [Database Models](#database-models)
5. [Nutrition Calculation & Sugar Logic](#nutrition-calculation--sugar-logic)
6. [NutriAI Architecture & Safety](#nutriai-architecture--safety)
7. [REST API Reference](#rest-api-reference)
8. [Frontend Pages & Routes](#frontend-pages--routes)
9. [Installation & Setup](#installation--setup)
10. [Testing & Build](#testing--build)
11. [Security Design](#security-design)
12. [Troubleshooting](#troubleshooting)

---

## Key Features

- **Ingredient-Based Meal Calculator:** Add any number of ingredients, adjust quantities and units (`g`, `kg`, `mg`, `ml`, `l`, `cup`, `tbsp`, `tsp`, `piece`, `serving`), see live previews, and save meals with authoritative server-side recalculation.
- **10 Tracked Nutrients:** Calories (`kcal`), Protein (`g`), Carbohydrates (`g`), Fat (`g`), Saturated Fat (`g`), Fibre (`g`), **Total Sugar** (`g`), **Added Sugar** (`g`), Sodium (`mg`), and Cholesterol (`mg`).
- **Total Sugar vs. Added Sugar Distinction:** Natural sugars in fruits and plain milk contribute to `totalSugar` without triggering false `addedSugar` warnings. Unknown added sugar from external APIs is preserved as `null` (`Unknown`) rather than guessed.
- **Multi-API + Offline Food Database:** Queries **Health Canada Canadian Nutrient File (CNF)**, **USDA FoodData Central**, **Open Food Facts**, and optional **API Ninjas** in parallel, backed by **2,415+ public foods** stored locally in MongoDB for offline/no-Wi-Fi use.
- **NutriAI (Google Gemini):** Reads only the authenticated user's nutrition data, estimates missing foods as **low–high nutrient ranges**, asks focused portion follow-ups (and always asks about milk/sugar for tea), and requires explicit confirmation before logging meals, saving private ingredients, adding shopping items, or logging water.
- **Goal Setup & Recommendations:** Optional onboarding & Profile setup using the **Mifflin-St Jeor** BMR estimate (displayed as informational) and activity multiplier to estimate **maintenance calories** for `maintain`, `cut`, or `bulk` goals—with safety guards for under-18 or health considerations and no silent overwriting of custom targets.
- **Complete Planning & Insights Suite:** Daily Dashboard, My Ingredients, My Recipes, Meal Planner, Shopping List, Water Tracker, Food Comparison, Nutrition History (Recharts), CSV Export, and Admin Dashboard.
- **Authentication:** Email/password with `bcrypt` + JWT HTTP-only cookies, single-use **Forgot/Reset Password** tokens, and **Continue with Google** OAuth.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React.js, Vite, Tailwind CSS, React Router, Axios, Recharts, Lucide Icons |
| **Backend** | Node.js, Express.js, Helmet, CORS, Cookie-Parser, Express Rate Limit |
| **Database** | MongoDB, Mongoose |
| **Auth & Security** | `bcrypt`, `jsonwebtoken` (HTTP-only cookies), `crypto` (SHA-256 reset tokens), Google `tokeninfo` |
| **External APIs** | Google Gemini (`generateContent`), Health Canada CNF, USDA FoodData Central, Open Food Facts, API Ninjas, Resend |

---

## Project Structure

```text
nutritrack/
├── .env.example                 # Environment variable template
├── package.json                 # Root scripts: install-all, dev, server, client, seed, build
├── README.md
├── server/
│   ├── server.js                # Express entry point, security middleware, rate limiters, /api/* routes
│   ├── config/
│   │   ├── constants.js         # FOOD_CATEGORIES, MEASUREMENT_UNITS, NUTRIENT_KEYS, DEFAULT_NUTRITION_GOALS, RANGE_WIDE_THRESHOLDS
│   │   └── db.js                # MongoDB connection
│   ├── controllers/             # auth, user, food, nutrition, meal, recipe, plan, shoppingList, water, admin, ai
│   ├── middleware/              # authMiddleware.js (protect, adminOnly), errorMiddleware.js
│   ├── models/                  # User, Food, Meal, Recipe, MealPlan, ShoppingList, WaterLog, Category, AiConversation
│   ├── routes/                  # Express routers for each resource
│   ├── services/
│   │   ├── foodService.js       # Combined local + parallel external API search & caching
│   │   ├── nutritionService.js  # Authoritative server-side ingredient resolution & meal totals
│   │   ├── aiService.js         # Isolated Gemini API client & user-scoped context builder
│   │   ├── aiTools.js           # Allowlisted read/prepare/execute tools for NutriAI
│   │   ├── emailService.js      # Resend email sender + dev console fallback
│   │   └── foodProviders/       # openFoodFactsProvider, usdaProvider, canadianNutrientFileProvider, apiNinjasProvider, providerUtils
│   ├── utils/                   # nutritionCalculator.js, goalCalculator.js, AppError.js, asyncHandler.js
│   ├── validators/              # schemas.js
│   ├── seeds/                   # seedDatabase.js, seedFoods.js, fetchOfflineFoods.js
│   └── tests/                   # aiActions.test.js, goalSetup.test.js
└── client/
    └── src/
        ├── App.jsx              # Public, ProtectedRoute, and AdminRoute definitions
        ├── layouts/             # AppLayout.jsx (responsive sidebar & topbar)
        ├── context/             # AuthContext, ThemeContext, ToastContext
        ├── services/api.js      # Axios instance with credentials & error formatting
        ├── utils/               # nutritionCalculator.js, dateUtils.js
        ├── components/          # CustomIngredientModal, FoodSearchPanel, NutritionSummaryGrid, GoogleSignInButton, ui/*
        └── pages/               # Dashboard, MealCalculator, NutriAI, FoodDatabase, MyIngredients, MyRecipes,
                                 # MealPlanner, NutritionHistory, ShoppingList, FoodComparison, WaterTracker,
                                 # Profile, Settings, AdminDashboard, Login, Register, ForgotPassword, ResetPassword, Landing
```

---

## Database Models

- **User:** `name`, `email`, `passwordHash`, `authProvider` (`local`/`google`), `googleId`, `role` (`user`/`admin`), `profile` (`heightCm`, `weightKg`, `age`, `sex`, `activityLevel`, `goalType`, `hasHealthConsiderations`, `preferredUnitSystem`), `nutritionGoals`, `resetPasswordTokenHash`, `resetPasswordExpiresAt`.
- **Food:** `name`, `brand`, `category`, `baseQuantity`, `baseUnit`, `nutritionPerBase`, `nutritionRange` (`low`/`high`), `isEstimated`, `isUncertain`, `uncertaintyNote`, `densityGPerMl`, `servingSizeGrams`, `servings`, `source` (`seed`, `custom`, `openfoodfacts`, `usda`, `cnf`, `apininjas`, `admin`), `externalId`, `owner`, `isPublic`.
- **Meal:** `owner`, `date` (`YYYY-MM-DD`), `mealName`, `category`, `recipeRef`, `servings`, `servingsConsumed`, `ingredients`, `totalNutrition`, `perServingNutrition`, `loggedNutrition`, `nutritionRange`, `isEstimated`, `isUncertain`, `uncertaintyNote`.
- **Recipe:** `owner`, `name`, `description`, `servings`, `ingredients`, `totalNutrition`, `perServingNutrition`.
- **MealPlan:** `owner`, `date`, `slot`, `recipe`, `servingsConsumed`.
- **ShoppingList:** `owner`, `name`, `items` (`name`, `quantity`, `unit`, `category`, `purchased`).
- **WaterLog:** `owner`, `date`, `targetMl`, `entries`, `totalAmountMl`.
- **AiConversation:** `owner`, `title`, `messages` (`role`, `content`), `pendingAction`, `lastActivityAt`.

---

## Nutrition Calculation & Sugar Logic

1. **Weight & Volume Conversions:**
   - Weight units (`g`, `kg`, `mg`) convert directly to grams.
   - Volume units (`ml`, `l`, `cup`, `tbsp`, `tsp`) require either `baseUnit === 'ml'`, explicit `densityGPerMl`, or an explicit `servings` entry—NutriTrack never invents `1 ml = 1 g`.
2. **Scaling Formula:**
   $$\text{Nutrient Amount} = \left(\frac{\text{Resolved Quantity}}{\text{Base Quantity}}\right) \times \text{Nutrient Per Base}$$
3. **Range Aggregation:**
   - Exact database foods contribute identically to `low` and `high` totals.
   - AI-estimated foods contribute their `low` and `high` values separately (`sumNutritionRanges`), with `uncertainMeals` attribution on the Dashboard.

---

## NutriAI Architecture & Safety

- **Allowlisted Tools (`server/services/aiTools.js`):**
  - Read-only: `get_daily_nutrition`, `search_foods`, `list_recipes`, `get_shopping_lists`.
  - Write (confirmation-gated): `prepare_log_meal`, `prepare_log_estimated_meal`, `prepare_save_estimated_food`, `prepare_add_shopping_items`, `prepare_log_water`.
- **Single-Use Confirmation:** Pending actions are stored per-user on `AiConversation.pendingAction`, cleared immediately upon confirmation or cancellation, and never replayed. Duplicate meal logs on the same date/category/name are rejected with `409 DUPLICATE_MEAL`.

---

## REST API Reference

| Group | Endpoints |
|---|---|
| **Health** | `GET /api/health` |
| **Auth** | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`, `POST /api/auth/google`, `GET /api/auth/me` |
| **Users** | `GET /api/users/profile`, `PUT /api/users/profile`, `PUT /api/users/goals`, `POST /api/users/recommend-goals` |
| **Foods** | `GET /api/foods`, `GET /api/foods/search`, `GET /api/foods/categories`, `GET /api/foods/:id`, `POST /api/foods`, `POST /api/foods/cache-external`, `PUT /api/foods/:id`, `DELETE /api/foods/:id` |
| **Nutrition** | `GET /api/nutrition/search`, `POST /api/nutrition/calculate`, `GET /api/nutrition/daily`, `GET /api/nutrition/weekly`, `GET /api/nutrition/monthly`, `GET /api/nutrition/export` |
| **Meals** | `GET /api/meals`, `GET /api/meals/:id`, `POST /api/meals`, `PUT /api/meals/:id`, `DELETE /api/meals/:id`, `POST /api/meals/:id/duplicate` |
| **Recipes** | `GET /api/recipes`, `GET /api/recipes/:id`, `POST /api/recipes`, `PUT /api/recipes/:id`, `DELETE /api/recipes/:id`, `POST /api/recipes/:id/duplicate` |
| **Plans** | `GET /api/plans`, `POST /api/plans`, `PUT /api/plans/:id`, `DELETE /api/plans/:id` |
| **Shopping Lists** | `GET /api/shopping-lists`, `POST /api/shopping-lists`, `POST /api/shopping-lists/from-recipes`, `PUT /api/shopping-lists/:id`, `DELETE /api/shopping-lists/:id` |
| **Water** | `GET /api/water`, `POST /api/water`, `DELETE /api/water/:id` |
| **NutriAI** | `GET /api/ai/status`, `GET /api/ai/conversations`, `GET /api/ai/conversations/:id`, `POST /api/ai/chat`, `POST /api/ai/conversations/:id/confirm`, `POST /api/ai/conversations/:id/cancel`, `DELETE /api/ai/conversations/:id` |
| **Admin** | `GET /api/admin/users`, `GET /api/admin/foods`, `POST /api/admin/foods`, `PUT /api/admin/foods/:id`, `DELETE /api/admin/foods/:id` |

---

## Frontend Pages & Routes

- **Public:** `/` (Landing), `/login`, `/register`, `/forgot-password`, `/reset-password`
- **Protected:** `/dashboard`, `/ai` (NutriAI), `/calculator`, `/foods`, `/ingredients`, `/recipes`, `/planner`, `/history`, `/shopping-list`, `/compare`, `/water`, `/profile`, `/settings`
- **Admin:** `/admin`

---

## Installation & Setup

### 1. Prerequisites
- **Node.js** v18+
- **MongoDB** running locally (`mongodb://127.0.0.1:27017/nutritrack`) or MongoDB Atlas

### 2. Install Dependencies
```bash
npm run install-all
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env` in the project root:
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/nutritrack
JWT_SECRET=replace_with_a_long_random_secret_string_at_least_32_chars
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173

# NutriAI (Google Gemini API)
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite

# Optional External Food API Keys
USDA_API_KEY=
API_NINJAS_KEY=

# Optional Google OAuth & Reset Email
GOOGLE_CLIENT_ID=
RESEND_API_KEY=
EMAIL_FROM=NutriTrack <onboarding@resend.dev>
```
*(For Google Sign-In on the frontend, set `VITE_GOOGLE_CLIENT_ID` in `client/.env`.)*

### 4. Seed & Populate Offline Foods
```bash
npm run seed
node server/seeds/fetchOfflineFoods.js 2000
```

### 5. Run Locally
```bash
npm run dev
```
- **Frontend:** `http://localhost:5173`
- **Backend API:** `http://localhost:5000`

---

## Testing & Build

```bash
node --test server/tests/aiActions.test.js server/tests/goalSetup.test.js
npm run build
```

---

## Security Design

- Passwords hashed with `bcrypt` (12 salt rounds); never returned in API responses.
- JWT stored in `httpOnly`, `sameSite: 'lax'` cookies.
- Ownership checks (`owner === req.user._id`) enforced on all user meals, recipes, custom foods, plans, shopping lists, water logs, and AI conversations.
- Rate limiting on `/api`, `/api/auth`, `/api/auth/forgot-password`, `/api/auth/reset-password`, and `/api/ai/chat`.
- All API keys (`GEMINI_API_KEY`, `USDA_API_KEY`, `RESEND_API_KEY`, `GOOGLE_CLIENT_ID`) remain strictly on the backend.

---

## Troubleshooting

- **MongoDB connection error:** Ensure the `MongoDB` Windows service is running (`mongodb://127.0.0.1:27017/nutritrack`).
- **NutriAI says not configured:** Add `GEMINI_API_KEY` to `.env` and restart the server.
- **No Wi-Fi / offline food search:** Local MongoDB already stores `2,415+` foods; set the search source filter to **Database & Seed** or search normally (external APIs fail gracefully).
