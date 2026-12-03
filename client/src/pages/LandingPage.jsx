import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Leaf,
  Calculator,
  Database,
  BookOpen,
  BarChart3,
  ArrowRight,
  CheckCircle2,
  Droplets,
  Sparkles,
  Scale,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const PREVIEW_INGREDIENTS = [
  { name: 'Chicken Breast (Raw)', grams: 150, calPer100: 165, pPer100: 31, cPer100: 0, fPer100: 3.6 },
  { name: 'Basmati Rice (Cooked)', grams: 180, calPer100: 130, pPer100: 2.7, cPer100: 28.2, fPer100: 0.3 },
  { name: 'Extra Virgin Olive Oil', grams: 10, calPer100: 884, pPer100: 0, cPer100: 0, fPer100: 100 },
  { name: 'Onion & Tomato', grams: 90, calPer100: 29, pPer100: 1.0, cPer100: 6.6, fPer100: 0.15 },
];

export function LandingPage() {
  const { user } = useAuth();
  const [chickenGrams, setChickenGrams] = useState(150);

  const previewRows = PREVIEW_INGREDIENTS.map((item, idx) => {
    const g = idx === 0 ? chickenGrams : item.grams;
    const factor = g / 100;
    return {
      ...item,
      grams: g,
      calories: Math.round(item.calPer100 * factor * 10) / 10,
      protein: Math.round(item.pPer100 * factor * 10) / 10,
      carbs: Math.round(item.cPer100 * factor * 10) / 10,
      fat: Math.round(item.fPer100 * factor * 10) / 10,
    };
  });

  const totals = previewRows.reduce(
    (acc, r) => ({
      calories: Math.round((acc.calories + r.calories) * 10) / 10,
      protein: Math.round((acc.protein + r.protein) * 10) / 10,
      carbs: Math.round((acc.carbs + r.carbs) * 10) / 10,
      fat: Math.round((acc.fat + r.fat) * 10) / 10,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );

  return (
    <div className="min-h-screen bg-[#0B0F10] text-[#F5F7F6] selection:bg-nt-accent/30">
      {/* Navbar */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0B0F10]/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-nt-accent text-[#06140E] shadow-glow">
              <Leaf className="h-5 w-5" />
            </div>
            <span className="text-lg font-extrabold tracking-tight">NutriTrack</span>
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-sm text-[#9AA8A3]">
            <a href="#features" className="hover:text-white transition-colors">
              Features
            </a>
            <a href="#calculator-preview" className="hover:text-white transition-colors">
              Meal Calculator
            </a>
            <a href="#workflow" className="hover:text-white transition-colors">
              Recipes & Dashboard
            </a>
          </nav>

          <div className="flex items-center gap-3">
            {user ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-nt-accent px-4 py-2 text-sm font-semibold text-[#06140E] hover:bg-nt-accentHover transition-all shadow-glow"
              >
                Open Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-xl border border-white/10 bg-[#171F20] px-4 py-2 text-sm font-medium text-white hover:border-nt-accent/40 transition-colors"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-nt-accent px-4 py-2 text-sm font-semibold text-[#06140E] hover:bg-nt-accentHover transition-all shadow-glow"
                >
                  Get Started
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden pt-16 pb-20 sm:pt-24 sm:pb-28">
        <div className="pointer-events-none absolute inset-x-0 -top-40 flex justify-center">
          <div className="h-[420px] w-[720px] rounded-full bg-nt-accent/15 blur-[130px]" />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-nt-accent/30 bg-nt-accent/10 px-3.5 py-1.5 text-xs font-semibold text-nt-mint">
                <Sparkles className="h-3.5 w-3.5" />
                Ingredient-First Nutrition Intelligence
              </div>

              <h1 className="text-4xl font-extrabold tracking-tight sm:text-6xl leading-[1.08]">
                Know What&apos;s on{' '}
                <span className="bg-gradient-to-r from-[#37C989] to-[#91E5BA] bg-clip-text text-transparent">
                  Your Plate.
                </span>
              </h1>

              <p className="text-lg text-[#9AA8A3] max-w-xl leading-relaxed">
                Build your meals, calculate their nutrition and understand your daily food intake, ingredient by
                ingredient. Built for everyday home cooking, Pakistani &amp; international dishes, athletes, and anyone
                curious about real food data.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  to={user ? '/calculator' : '/register'}
                  className="inline-flex items-center gap-2 rounded-xl bg-nt-accent px-6 py-3.5 text-sm font-bold text-[#06140E] hover:bg-nt-accentHover transition-all shadow-glow"
                >
                  Get Started Free
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to={user ? '/dashboard' : '/login'}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-[#171F20] px-6 py-3.5 text-sm font-semibold text-white hover:border-nt-accent/40 transition-colors"
                >
                  {user ? 'Go to Dashboard' : 'Login to Account'}
                </Link>
              </div>

              <div className="grid grid-cols-3 gap-4 pt-4 border-t border-white/10 max-w-md">
                <div>
                  <p className="font-mono text-xl font-bold text-nt-mint">9</p>
                  <p className="text-xs text-[#9AA8A3]">Nutrients Tracked</p>
                </div>
                <div>
                  <p className="font-mono text-xl font-bold text-nt-mint">10</p>
                  <p className="text-xs text-[#9AA8A3]">Measurement Units</p>
                </div>
                <div>
                  <p className="font-mono text-xl font-bold text-nt-mint">Live</p>
                  <p className="text-xs text-[#9AA8A3]">Open Food Facts API</p>
                </div>
              </div>
            </div>

            {/* Dashboard Preview Mock */}
            <div className="lg:col-span-6">
              <div className="rounded-3xl border border-nt-accent/25 bg-[#121819] p-5 sm:p-6 shadow-card">
                <div className="flex items-center justify-between pb-4 mb-4 border-b border-white/10">
                  <div>
                    <p className="text-xs text-[#9AA8A3]">Daily Nutrition Overview</p>
                    <h3 className="text-base font-bold">Sample Day Snapshot</h3>
                  </div>
                  <span className="rounded-full bg-nt-accent/15 border border-nt-accent/30 px-3 py-1 text-xs font-medium text-nt-mint">
                    Preview
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
                  {[
                    { label: 'Calories', val: '1,950', unit: 'kcal', pct: '89%' },
                    { label: 'Protein', val: '134', unit: 'g', pct: '95%' },
                    { label: 'Carbs', val: '210', unit: 'g', pct: '84%' },
                    { label: 'Fat', val: '58', unit: 'g', pct: '89%' },
                  ].map((stat) => (
                    <div key={stat.label} className="rounded-2xl border border-white/10 bg-[#171F20] p-3">
                      <p className="text-[11px] text-[#9AA8A3]">{stat.label}</p>
                      <p className="mt-1 font-mono text-lg font-bold text-white">
                        {stat.val}
                        <span className="ml-1 text-xs font-normal text-[#9AA8A3]">{stat.unit}</span>
                      </p>
                      <div className="mt-2 h-1.5 w-full rounded-full bg-white/10">
                        <div className="h-full rounded-full bg-nt-accent" style={{ width: stat.pct }} />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="space-y-2.5">
                  {[
                    { cat: 'Breakfast', name: 'Oats, Milk & Boiled Eggs', kcal: '440 kcal', macros: 'P 24g • C 52g • F 14g' },
                    { cat: 'Lunch', name: 'Chicken Rice Bowl', kcal: '675 kcal', macros: 'P 52g • C 68g • F 18g' },
                    { cat: 'Dinner', name: 'Daal Masoor & 2 Whole Wheat Roti', kcal: '585 kcal', macros: 'P 26g • C 88g • F 11g' },
                  ].map((meal) => (
                    <div
                      key={meal.name}
                      className="flex items-center justify-between rounded-xl border border-white/10 bg-[#171F20] px-4 py-3"
                    >
                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-nt-mint">
                          {meal.cat}
                        </span>
                        <p className="text-sm font-semibold">{meal.name}</p>
                        <p className="text-xs text-[#9AA8A3]">{meal.macros}</p>
                      </div>
                      <span className="font-mono text-sm font-bold text-nt-mint">{meal.kcal}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Meal Calculator Preview */}
      <section id="calculator-preview" className="py-16 border-t border-white/10 bg-[#121819]/60">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-nt-mint">Live Math Preview</p>
              <h2 className="mt-1 text-2xl sm:text-3xl font-extrabold">Try the Ingredient Scaling Math</h2>
              <p className="mt-1 text-sm text-[#9AA8A3]">
                Slide the chicken breast quantity below to see how NutriTrack recalculates every nutrient instantly.
              </p>
            </div>
            <Link
              to="/register"
              className="inline-flex items-center gap-2 text-sm font-semibold text-nt-mint hover:underline"
            >
              Open Full Meal Calculator
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="rounded-3xl border border-white/10 bg-[#171F20] p-6 shadow-card">
            <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-nt-accent/25 bg-[#121819] p-4">
              <div>
                <p className="text-sm font-semibold">Interactive Demo: Chicken Breast Quantity</p>
                <p className="text-xs text-[#9AA8A3]">Formula: (grams / 100) × nutrient per 100g</p>
              </div>
              <div className="flex items-center gap-4">
                <input
                  type="range"
                  min="50"
                  max="350"
                  step="10"
                  value={chickenGrams}
                  onChange={(e) => setChickenGrams(Number(e.target.value))}
                  className="w-44 accent-[#37C989]"
                />
                <span className="font-mono text-sm font-bold text-nt-mint w-16 text-right">{chickenGrams}g</span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-xs text-[#9AA8A3]">
                    <th className="pb-3 font-medium">Ingredient</th>
                    <th className="pb-3 font-medium">Quantity</th>
                    <th className="pb-3 font-medium">Calories</th>
                    <th className="pb-3 font-medium">Protein</th>
                    <th className="pb-3 font-medium">Carbs</th>
                    <th className="pb-3 font-medium">Fat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 font-mono tabular-nums">
                  {previewRows.map((row) => (
                    <tr key={row.name}>
                      <td className="py-3 font-sans font-medium text-white">{row.name}</td>
                      <td className="py-3 text-[#9AA8A3]">{row.grams} g</td>
                      <td className="py-3 text-nt-mint">{row.calories} kcal</td>
                      <td className="py-3">{row.protein} g</td>
                      <td className="py-3">{row.carbs} g</td>
                      <td className="py-3">{row.fat} g</td>
                    </tr>
                  ))}
                  <tr className="bg-nt-accent/10 font-bold">
                    <td className="py-3.5 px-2 font-sans text-nt-mint" colSpan={2}>
                      Total Meal Nutrition (Chicken Rice Bowl)
                    </td>
                    <td className="py-3.5 text-nt-mint">{totals.calories} kcal</td>
                    <td className="py-3.5">{totals.protein} g</td>
                    <td className="py-3.5">{totals.carbs} g</td>
                    <td className="py-3.5">{totals.fat} g</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section id="features" className="py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-xs font-semibold uppercase tracking-wider text-nt-mint">Built for Real Kitchens</p>
            <h2 className="mt-2 text-3xl font-extrabold">Everything You Need to Understand Your Food</h2>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: Calculator,
                title: 'Live Ingredient Calculator',
                desc: 'Add any combination of ingredients, adjust grams, kg, ml, cups, tbsp, or pieces, and watch all 9 nutrients recalculate automatically.',
              },
              {
                icon: Database,
                title: 'Real Food Database + Custom Foods',
                desc: 'Search Open Food Facts live alongside seeded Pakistani & international foods, or create your own private ingredients with custom serving weights.',
              },
              {
                icon: BookOpen,
                title: 'Recipe & Serving Math',
                desc: 'Cook a multi-serving pot of daal or biryani, divide nutrition per serving automatically, and log portions to your day in one click.',
              },
              {
                icon: BarChart3,
                title: 'Daily, Weekly & Monthly Trends',
                desc: 'Interactive Recharts visualizations track calories, protein, carbs, fat, fibre, sugar, sodium, and cholesterol over custom date ranges.',
              },
              {
                icon: Scale,
                title: 'Food Comparison & Meal Planner',
                desc: 'Compare two ingredients side by side, plan future meals on a calendar, and generate combined shopping lists directly from your recipes.',
              },
              {
                icon: Droplets,
                title: 'Hydration & CSV Data Export',
                desc: 'Track daily water intake independently from meals and export your complete meal logs, ingredients, and daily totals to CSV.',
              },
            ].map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="rounded-2xl border border-white/10 bg-[#171F20] p-6 hover:border-nt-accent/40 transition-all"
                >
                  <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-nt-accent/15 text-nt-accent">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-bold mb-2">{feat.title}</h3>
                  <p className="text-sm text-[#9AA8A3] leading-relaxed">{feat.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Workflow Preview */}
      <section id="workflow" className="py-16 border-t border-white/10 bg-[#121819]/60">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl border border-nt-accent/25 bg-gradient-to-br from-[#171F20] to-[#121819] p-8 sm:p-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
            <div className="space-y-4 max-w-2xl">
              <h2 className="text-2xl sm:text-3xl font-extrabold">Ready to track meals accurately?</h2>
              <div className="grid sm:grid-cols-2 gap-2.5 text-sm text-[#9AA8A3]">
                {[
                  'Server-validated math (no fake totals)',
                  'Custom meal categories (Sehri, Post-Workout, etc.)',
                  'Density-aware volume & weight conversions',
                  'Isolated private user accounts & recipes',
                ].map((pt) => (
                  <div key={pt} className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-nt-accent shrink-0" />
                    <span>{pt}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-nt-accent px-6 py-3 text-sm font-bold text-[#06140E] hover:bg-nt-accentHover shadow-glow"
              >
                Create Free Account
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 py-8 text-center text-xs text-[#9AA8A3]">
        <div className="mx-auto max-w-7xl px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Leaf className="h-4 w-4 text-nt-accent" />
            <span className="font-semibold text-white">NutriTrack</span>
            <span>— Ingredient-Based Nutrition Tracking</span>
          </div>
          <p>Built with React, Tailwind CSS, Express, and MongoDB.</p>
        </div>
      </footer>
    </div>
  );
}
