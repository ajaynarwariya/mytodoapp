# Aysa: requirements

Aysa is a personal health and work assistant for one person's Android phone. It watches over water, sleep, phone use, medicine, meals, steps, mood and work, and reminds and guides at the right moment. All data stays on the phone.

- **Platform:** Android only, installed as an APK (no Play Store needed)
- **Tech:** React Native + Expo (TypeScript), Expo development build, small Kotlin modules where Android APIs need them
- **Language:** English
- **Assistant:** built-in rules and tips (no AI, works offline). Real AI chat may come later.
- **Design:** the Aysa design system (teal + marigold, Outfit + Manrope, light and dark mode)

## Health

### Water
- Daily goal in glasses; glass size (150–500 ml)
- One-tap "Add a glass"; remove a wrong entry
- Reminder only if no glass has been logged for a chosen time (45 min to 3 h)
- "I drank a glass" button on the reminder
- No reminders while asleep or in the last 30 min before bedtime; stops once the goal is reached
- 7-day history

### Sleep
- Bedtime reminder 30 min before
- Automatic sleep guess from phone use: last use after 9 PM = fell asleep; first unlock after at least 3 h of no use = woke up; short checks at night are ignored
- Morning question: "You slept 11:40 PM → 6:50 AM. Correct?" with a fix option
- Sleep history

### Steps and exercise
- Steps today from the phone's step sensor, daily goal
- "You've been sitting for an hour, stand up" reminder

### Medicine
- Name, dose, times; "Taken ✓" button; repeat reminder if not marked

### Meals
- Breakfast, lunch and dinner reminders; mark as eaten; simple healthy tips

### Mood and stress
- One-tap daily mood (5 faces); 1-minute breathing exercise

## Phone

### Screen time
- Total phone time and time per app, today and this week; number of unlocks
- Needs Android "Usage access" permission (granted once in Settings)

### Strict blocking
- Daily limit per app (e.g. Instagram 45 min); total phone limit
- Blocked times (e.g. 11 PM–6 AM) and focus times (e.g. 10 AM–1 PM)
- Always-allowed apps that are never blocked (Phone, SMS, WhatsApp calls, Maps, banking, camera)
- When blocked: full Aysa screen over the app with only "Go home"
- Emergency unlock: 60-second wait, 5 minutes of use, max 3 a day
- Strict mode: raising a limit only takes effect tomorrow; turning Aysa off needs a 5-minute wait
- Needs Accessibility permission and a foreground service; guide the user through "Autostart" and "No battery restriction" on Xiaomi, Oppo, Vivo, Realme and Samsung

## Work
- Tasks with priority (high/medium/low), category, notes
- Focus timer (25 min work / 5 min break)
- Daily work plan

## Assistant
- Morning plan: last night's sleep, today's tasks, water goal, medicine times
- Night report: water, sleep, steps, screen time, mood, plus one tip for tomorrow
- Weekly history and charts

## Everywhere
- Every reminder type has its own on/off switch and timing
- All reminders stay quiet during sleep time
- Light, dark or same-as-phone theme
- Backup export and import
- Home-screen widget with today's summary

## Build phases

| Phase | Scope | Status |
|---|---|---|
| 1 | App base, Today dashboard, water tracking and smart reminders, settings, welcome setup | ✅ Done |
| 2 | Screen time + sleep guess (Usage access) | Next |
| 3 | Strict blocking | |
| 4 | Medicine, meals, steps | |
| 5 | Work tasks + focus timer, mood | |
| 6 | Morning plan, night report, history charts, widget, backup | |
