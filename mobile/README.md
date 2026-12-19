# NutriTrack Mobile (React Native + Expo)

The official React Native + Expo TypeScript mobile application for **NutriTrack**, sharing the same Express backend, MongoDB database, JWT authentication, and nutrition calculation rules as the NutriTrack website.

## Prerequisites
- **Node.js** v18+
- **Expo Go** app on Android/iOS (or Android Studio Emulator / Xcode Simulator)
- Running NutriTrack backend (`npm run server` in the repository root)

## Installation
```bash
cd mobile
npm install
```

## Environment Variables
Copy `.env.example` to `.env` inside `mobile/`:
```env
# Android Emulator uses http://10.0.2.2:5000/api
# Physical phone on the same Wi-Fi uses your computer's LAN IP, e.g. http://192.168.1.50:5000/api
# Production uses your deployed HTTPS backend URL
EXPO_PUBLIC_API_URL=http://10.0.2.2:5000/api
EXPO_PUBLIC_GOOGLE_CLIENT_ID=your_google_client_id.apps.googleusercontent.com
```
> **Important:** `localhost` on a physical phone refers to the phone itself. When testing in Expo Go on a real device, `src/services/api.ts` also automatically infers your dev machine's LAN IP from Expo's `hostUri` if `EXPO_PUBLIC_API_URL` is not overridden with a production URL.

## Development Commands
```bash
cd mobile
npm start            # Start Expo Metro bundler
npm run android      # Launch on Android Emulator / connected device
npm run ios          # Launch on iOS Simulator (macOS)
npm run typecheck    # Run TypeScript compiler check (tsc --noEmit)
npm test             # Run mobile unit/structure tests
```

## Features & Architecture
- **Shared Auth & SecureStore:** JWT stored in `expo-secure-store` (encrypted device storage). Supports email/password login, registration with optional BMR/TDEE goal setup, Google Sign-In, Forgot/Reset Password, and persistent sessions.
- **5-Tab Navigation:** `Home`, `Diary`, `Add`, `NutriAI`, `Profile`.
- **Full Website Parity:** Meal Calculator, Food Database (local + USDA + CNF + Open Food Facts), My Ingredients, My Recipes, Meal Planner, Shopping Lists, Water Tracker, Food Comparison, CSV Export (`expo-file-system` + `expo-sharing`), Settings, Admin Dashboard.
- **Mobile-Exclusive Features:**
  - Camera **Barcode Scanner** (`expo-camera`) with local DB -> Open Food Facts -> manual fallback
  - **AI Meal Photo Recognition** (`expo-image-picker` + Gemini Vision `/api/ai/analyze-photo`) + private meal photo attachments (`MealPhoto` collection)
  - **Weight Tracking** + SVG trend chart
  - **Daily Nutrition Score (0–100)**, **Streaks**, **Achievements**, & **Weekly/Monthly Reports**
  - **Push & Local Notifications** (`expo-notifications`) + In-App Notification Centre
  - **Biometric App Lock** (`expo-local-authentication`)
  - **English & Urdu (RTL)** localization (`NutriAI` always responds in English)

## Home-Screen Widgets (Platform Limitation Note)
`src/services/widgets.ts` provides the authenticated `fetchWidgetSnapshot()` data layer for Nutrition and Water widgets. Native Android `AppWidget` and iOS `WidgetKit` extensions cannot run inside standard Expo Go; they require generating native projects via `npx expo prebuild` / EAS Development Build (`eas build`).

## Building for Production
1. Set `EXPO_PUBLIC_API_URL` to your deployed HTTPS backend URL.
2. Build Android AAB/APK or iOS IPA with EAS CLI:
   ```bash
   npx eas build --platform android
   npx eas build --platform ios
   ```
