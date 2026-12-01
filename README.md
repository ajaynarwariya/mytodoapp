# Aysa

Your day, looked after. A personal health and work assistant for Android, built with React Native and Expo.

See [REQUIREMENTS.md](REQUIREMENTS.md) for the full feature list and build phases.

## What works now (phase 1)

- Welcome setup: name, wake-up time, bedtime, water goal, glass size
- **Today** screen: greeting, a built-in tip, today's water, what's coming next
- **Water** screen: progress ring, add a glass, 7-day chart, today's log with remove
- **Smart water reminders**: only after a set time with no glass logged, never while asleep, stop at the goal, with an "I drank a glass" button
- **Settings**: routine, reminder timing, glass size, light/dark/system theme, test reminder
- Data is saved on the phone only

## Phase 2

- **Phone** tab: screen time today and yesterday, unlocks, per-app time with icons, 7-day chart (needs Android "Usage access")
- **Sleep guess** from when you stopped and started using the phone, with a morning "Is this right?" card and manual fix
- **Bedtime reminder** 30 minutes before bedtime
- **Eye rest** nudge after long continuous use (checked by a background job about every 15 minutes)
- **Phone setup** screen: notifications, usage access, battery restriction and brand-specific autostart steps
- Reminders survive a phone restart (handled by expo-notifications) and are refreshed by the background job

## Phase 3

- **Money** tab: month view with spent, income and budget left per day; spending by category; search; edit; export to CSV
- **Bank SMS auto-add**: reads bank/UPI SMS on the phone (SBI, HDFC, ICICI, Axis, Kotak formats and more), skips OTPs, dues, requests, failed payments and offers, merges duplicates, guesses the category and learns from your choices
- **Budgets**: monthly and per category, alerts at 80% and 100%
- **App lock** with fingerprint, face or phone PIN
- **Is everything working?** screen now also covers SMS permission

Screen time uses a small local native module in `modules/aysa-usage` (Kotlin, Android UsageStatsManager).

## Project layout

```
src/app/            screens (Expo Router)
  _layout.tsx       fonts, theme, notification handling, first-run guard
  welcome.tsx       first-run setup
  (tabs)/           Today, Water, Settings
src/components/     shared UI built from the design tokens
src/lib/schedule.ts pure time and reminder planning (unit tested)
src/lib/notifications.ts  scheduling with expo-notifications
src/store/useAysa.ts      app data, saved with AsyncStorage
src/theme/tokens.ts       Aysa design system tokens
```

## Commands

```bash
npm install
```

```bash
npm test
```

```bash
npm run typecheck
```

```bash
npx expo start
```

Building an installable APK uses EAS Build (`npx eas-cli@latest build -p android --profile preview`) and needs an expo.dev account.
