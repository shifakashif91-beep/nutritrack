import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { ProtectedRoute, AdminRoute } from './components/ProtectedRoute';
import { AppLayout } from './layouts/AppLayout';

import { LandingPage } from './pages/LandingPage';
import { RegisterPage } from './pages/RegisterPage';
import { LoginPage } from './pages/LoginPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { DashboardPage } from './pages/DashboardPage';
import { MealCalculatorPage } from './pages/MealCalculatorPage';
import { FoodDatabasePage } from './pages/FoodDatabasePage';
import { MyIngredientsPage } from './pages/MyIngredientsPage';
import { MyRecipesPage } from './pages/MyRecipesPage';
import { MealPlannerPage } from './pages/MealPlannerPage';
import { NutritionHistoryPage } from './pages/NutritionHistoryPage';
import { ShoppingListPage } from './pages/ShoppingListPage';
import { FoodComparisonPage } from './pages/FoodComparisonPage';
import { WaterTrackerPage } from './pages/WaterTrackerPage';
import { ProfilePage } from './pages/ProfilePage';
import { SettingsPage } from './pages/SettingsPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { NutriAIPage } from './pages/NutriAIPage';

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              {/* Public Routes */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />

              {/* Protected User Routes */}
              <Route element={<ProtectedRoute />}>
                <Route element={<AppLayout />}>
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/calculator" element={<MealCalculatorPage />} />
                  <Route path="/foods" element={<FoodDatabasePage />} />
                  <Route path="/ingredients" element={<MyIngredientsPage />} />
                  <Route path="/recipes" element={<MyRecipesPage />} />
                  <Route path="/planner" element={<MealPlannerPage />} />
                  <Route path="/history" element={<NutritionHistoryPage />} />
                  <Route path="/shopping-list" element={<ShoppingListPage />} />
                  <Route path="/compare" element={<FoodComparisonPage />} />
                  <Route path="/water" element={<WaterTrackerPage />} />
                  <Route path="/profile" element={<ProfilePage />} />
                  <Route path="/settings" element={<SettingsPage />} />
                  <Route path="/ai" element={<NutriAIPage />} />

                  {/* Admin-Only Route */}
                  <Route element={<AdminRoute />}>
                    <Route path="/admin" element={<AdminDashboardPage />} />
                  </Route>
                </Route>
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
