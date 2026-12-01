# Aysa

Your day, looked after. A personal health, money and work assistant for Android, built with React Native and Expo.
All data stays on the phone. See [REQUIREMENTS.md](REQUIREMENTS.md) for the full feature list.

## What's in the app (v1.0)

**Today** – greeting and tip, health score, water, last night's sleep, phone use, money today, today's tasks, emergency call. Settings is the gear at the top.

**Health** – Water (smart reminders, 7-day chart) · Medicine (dose reminders with Taken button, follow-up, refill alerts) · Meals · Steps (Android step counter, stand-up nudges) · Weight (trend, BMI) · Doctor visits.

**Plan** – Tasks (work/personal, priority, dates) · Habits with streaks and phone-down challenges · Focus timer · Mood with a breathing exercise.

**Phone** – Screen time per app, unlocks, 7-day chart · Limits: Strict / Gentle / Free per app, bedtime and focus blocking, strict mode, emergency unlock.

**Money** – Spending (bank SMS auto-add, categories, budgets, search, CSV) · Bills and subscriptions · Savings goals · Lend and borrow.

**Assistant** – Morning plan and night report notifications, daily health score, weekly goals, calendar, journal, badges, quiet hours, night mode, home-screen widget, backup and restore, app lock.

## How it is built

```
src/app/                  screens (Expo Router)
  (tabs)/                 Today, Health, Plan, Phone, Money
  settings, setup, report, calendar, backup, *-edit   other screens
src/components/           UI built from the design tokens
src/lib/                  logic; files with a .test.ts next to them are pure and unit tested
src/store/                saved data (zustand + AsyncStorage), one store per area
src/theme/tokens.ts       Aysa design system (light, dark and night palettes)
modules/aysa-usage/       local native module (Kotlin): screen time, SMS, step counter,
                          home-screen widget, app blocker (accessibility service + block screen)
```

A background task (about every 15 minutes) refreshes reminders, reads bank SMS, updates steps,
the sleep guess, challenges, reports, badges, gentle app nudges and the widget.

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
npm run lint
```

```bash
npx expo start
```

Build an installable APK with EAS (needs the expo.dev project access):

```bash
npx eas-cli@latest build -p android --profile preview
```

## Android permissions the user grants in the app

Notifications · Usage access (screen time, sleep, eye rest, challenges, limits) · SMS (expense auto-add) ·
Physical activity (steps) · Accessibility "Aysa app limits" (Strict blocking) · Battery unrestricted and
Autostart (brand-specific) · Fingerprint/PIN (app lock). All are explained on the "Is everything working?" screen.
