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
