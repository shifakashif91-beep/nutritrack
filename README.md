# NutriTrack — Full-Stack Nutrition Tracking Web Application

**Know What's on Your Plate.**  
NutriTrack is an ingredient-first nutrition tracking web application built with **React, Vite, Tailwind CSS, Node.js, Express, and MongoDB**. Users build meals from individual ingredients (or saved recipes), adjust quantities and measurement units in real time, log meals to any date, and track **9 nutrients**: Calories, Protein, Carbohydrates, Fat, Saturated Fat, Fibre, Sugar, Sodium, and Cholesterol.

---

## Technology Stack

**Frontend**
- React.js 18 + Vite
- JavaScript (ES Modules)
- Tailwind CSS (Dark-first design system with optional Light mode)
- React Router v6
- Axios
- Recharts
- Lucide Icons

**Backend**
- Node.js + Express.js (REST API)
- MongoDB + Mongoose
- Authentication: `bcrypt` password hashing + `jsonwebtoken` stored in `httpOnly` cookies (`SameSite=Lax`)
- Security: `helmet`, `cors` with credentials, `express-rate-limit`, server-side validation & ownership checks

**External Food API**
- **Open Food Facts** (no API key required; live product search normalized to per-100g values)
- Optional **USDA FoodData Central** support if `USDA_API_KEY` is provided in `.env`

---

## Project Structure

```text
nutritrack/
├── client/                     # React + Vite + Tailwind frontend
│   ├── src/
│   │   ├── components/         # Reusable UI primitives, FoodSearchPanel, modals
│   │   ├── context/            # AuthContext, ThemeContext, ToastContext
│   │   ├── layouts/            # AppLayout (Sidebar + Topbar)
│   │   ├── pages/              # All 16 application pages
│   │   ├── services/           # Axios API client
│   │   └── utils/              # Live nutrition math & date helpers
│   ├── index.html
│   ├── tailwind.config.js
│   └── vite.config.js
├── server/                     # Node.js + Express + Mongoose backend
│   ├── config/                 # DB connection & constants
│   ├── controllers/            # REST API controllers
│   ├── middleware/             # JWT auth, admin guard, error handler
│   ├── models/                 # User, Food, Recipe, Meal, MealPlan, ShoppingList, WaterLog, Category
│   ├── routes/                 # Express route definitions
│   ├── seeds/                  # Seed foods (Pakistani + international) & seed script
│   ├── services/               # Food search (MongoDB + Open Food Facts) & nutrition service
│   ├── utils/                  # Authoritative server-side nutritionCalculator.js
│   ├── validators/             # Input validation helpers
│   └── server.js
├── .env.example
├── package.json
└── README.md
```

---

## Prerequisites & Installation

1. **Install Node.js (LTS v18 or v20+)**: Download from [https://nodejs.org](https://nodejs.org)
2. **Install MongoDB Community Server** (or create a free MongoDB Atlas cluster):
   - Local Windows installer: [https://www.mongodb.com/try/download/community](https://www.mongodb.com/try/download/community)
   - Make sure the MongoDB service is running (`mongod`).

3. **Install all dependencies** from the root `nutritrack/` folder:
   ```bash
   npm run install-all
   ```

---

## Environment Configuration

1. Copy `.env.example` to `.env` in the root folder:
   ```bash
   copy .env.example .env
   ```
   *(On macOS/Linux: `cp .env.example .env`)*

2. Review `.env`:
   - `MONGODB_URI=mongodb://127.0.0.1:27017/nutritrack` (or your MongoDB Atlas URI)
   - `JWT_SECRET=` set a long random string
   - `CLIENT_URL=http://localhost:5173`
   - `USDA_API_KEY=` *(optional; Open Food Facts works without any key)*

---

## Seed Demo Data (Recommended)

Populate MongoDB with the 14 food categories, illustrative Pakistani & international demo foods (Roti, Chapati, Paratha, Daal, Biryani, Chicken Karahi, Chana, Nihari, Shami Kebab, Chicken Breast, Rice, Olive Oil, Oats, etc.), and a demo admin account:

```bash
npm run seed
```

- **Default Seed Admin** (configurable in `.env`): `admin@nutritrack.local` / `AdminNutri123!`
- Regular users who register via `/register` always receive the standard `'user'` role.

---

## Running the Application

**Run both Frontend and Backend together:**
```bash
npm run dev
```

**Or run them separately:**
- Backend API (`http://localhost:5000`): `npm run server`
- Frontend Web (`http://localhost:5173`): `npm run client`

---

## Key Features & Pages

1. **Landing Page (`/`)**: Hero, interactive Chicken Rice Bowl calculator preview, feature overview.
2. **Register & Login (`/register`, `/login`)**: Secure `bcrypt` + `httpOnly` cookie JWT authentication.
3. **Dashboard (`/dashboard`)**: Date selector, daily totals for all 9 nutrients, goal progress bars, 7-day Recharts trend, hydration quick-add, meals list, CSV export.
4. **Meal Calculator (`/calculator`)**: Live ingredient search + custom ingredient modal, inline quantity/unit editing, density-aware unit conversion, per-serving math, ingredient contribution chart, save/update/duplicate/save-as-recipe.
5. **Food Database (`/foods`)**: Combined search across seeded foods, user custom foods, and live Open Food Facts API.
6. **My Ingredients (`/ingredients`)**: Private custom ingredient CRUD isolated per user.
7. **My Recipes (`/recipes`)**: Multi-ingredient recipes with per-serving nutrition and one-click daily logging.
8. **Meal Planner (`/planner`)**: Schedule future meals and move them to your daily log.
9. **Nutrition History (`/history`)**: 7-day, 30-day, and custom date range Recharts analytics + CSV export.
10. **Shopping List (`/shopping-list`)**: Manual lists or auto-generated combined lists from recipes.
11. **Food Comparison (`/compare`)**: Side-by-side comparison of any two foods.
12. **Water Tracker (`/water`)**: Independent daily hydration tracking.
13. **Profile & Settings (`/profile`, `/settings`)**: User profile, customizable nutrition targets, Dark/Light theme toggle, CSV export.
14. **Admin Dashboard (`/admin`)**: Role-protected (`admin` only) user & food database management.

---

## Security & Authentication Notes

- Passwords are hashed with `bcrypt` (12 salt rounds) and never returned in API responses.
- JWTs are stored in `httpOnly`, `SameSite=Lax` cookies so client-side JavaScript cannot read the token (mitigating XSS token theft).
- Every user-owned resource (`Meal`, `Recipe`, `MealPlan`, `ShoppingList`, `WaterLog`, private `Food`) enforces `owner === req.user._id` on the backend.
- All nutrition totals are authoritatively recalculated on the server before saving to MongoDB.

---

## Troubleshooting

- **`MongoDB connection error`**: Ensure MongoDB is running locally on port `27017` or update `MONGODB_URI` in `.env`.
- **`Open Food Facts request timed out`**: External APIs depend on internet connectivity; NutriTrack gracefully falls back to your local MongoDB foods when offline.
- **Port 5000 or 5173 already in use**: Change `PORT` in `.env` or close the conflicting process.


## NutriAI Setup (Google Gemini API)

NutriTrack includes **NutriAI**, a built-in AI nutrition assistant powered by Google's Gemini API.

1. Get a free Gemini API key from [Google AI Studio](https://aistudio.google.com/app/apikey).
2. Add the following environment variables to your root `.env` file (never commit `.env` to GitHub):

```env
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
```

3. Restart the backend server (`npm run dev`).
4. Open **NutriAI** from the sidebar (`/ai`) to ask questions about your logged meals, goals, added sugar, recipes, and meal ideas. If `GEMINI_API_KEY` is not set, NutriAI displays a setup notice while all other NutriTrack features continue working normally.
