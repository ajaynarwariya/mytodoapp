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

### Weight and body
- Log weight (weekly is enough), see a chart over time

### Doctor visits and medicine refills
- "Medicine runs out in 3 days" based on pills left and dose
- Appointment reminders ("Checkup on 15 Jan")

## Phone

### Screen time
- Total phone time and time per app, today and this week; number of unlocks
- Needs Android "Usage access" permission (granted once in Settings)

### App limits and blocking (mode chosen per app)
Every app gets one of three modes, chosen by the user from a list of apps with today's usage:

| Mode | When the app's limit is reached, or during bedtime/focus time | Example |
|---|---|---|
| **Strict** | Full Aysa block screen over the app with only "Go home"; only the emergency unlock gets past it | Instagram, YouTube, games |
| **Gentle** | Friendly notification with a tip; the app keeps working | Facebook, news, shopping |
| **Free** (default) | No limit, no reminder, never blocked; time is still counted | WhatsApp, Phone, Maps, banking, work apps |

- Daily limit per app (e.g. Instagram 45 min); optional total phone limit (gentle only)
- Blocked times (e.g. 11 PM–6 AM) and focus times (e.g. 10 AM–1 PM) apply to Strict apps; Gentle apps get a nudge
- Phone, SMS, emergency contact and Aysa itself can never be set to Strict
- Emergency unlock: 60-second wait, 5 minutes of use, max 3 a day
- Strict mode: raising a limit only takes effect tomorrow; turning Aysa off needs a 5-minute wait
- Needs Accessibility permission and a foreground service; guide the user through "Autostart" and "No battery restriction" on Xiaomi, Oppo, Vivo, Realme and Samsung

### Eye rest
- After 20 minutes of continuous phone use: "Look at something far away for 20 seconds"

### "Phone down" challenges
- e.g. no phone for the first 30 min after waking, no phone during meals, no phone in the last hour before bed
- Aysa tracks whether you kept the challenge (from usage data)

## Work and personal tasks
- Tasks with priority (high/medium/low), category, notes
- Personal tasks too, not only work: home, bills, calls
- Focus timer (25 min work / 5 min break)
- Daily work plan

### Daily habits and streaks
- Your own habits that repeat every day (e.g. "Morning walk", "Read 10 pages")
- 🔥 streak per habit; a missed day simply restarts the streak, no shaming

## Assistant
- Morning plan: last night's sleep, today's tasks, water goal, medicine times
- Night report: water, sleep, steps, screen time, mood, plus one tip for tomorrow
- Weekly history and charts
- **Daily health score** out of 100 from water, sleep, steps, screen time and mood
- **Weekly goals**, e.g. "Sleep before 11 PM on 5 nights this week"
- **Calendar view**: tap any past day to see everything from that day
- **Quick journal**: one line a day, "How was today?"
- **Badges**, e.g. "7 days of water goal", "First week under 3 h screen time"

## Everywhere
- Every reminder type has its own on/off switch and timing
- All reminders stay quiet during sleep time
- **Smart quiet hours**: no reminders during meetings, prayer time or focus time (user-defined)
- **Night mode**: extra dim, warm colours after bedtime
- Light, dark or same-as-phone theme
- Backup export and import
- Home-screen widget with today's summary

## Safety and reliability
- **App lock**: fingerprint or PIN to open Aysa; also needed to change Strict apps or turn blocking off
- **Restart-proof reminders**: after the phone restarts, Aysa sets all reminders again automatically
- **Battery check**: detects if battery saver is killing Aysa and shows step-by-step fixes for the phone brand
- **Emergency contact**: one-tap call to a family member from Aysa; never blocked, even in strict mode
- **"Is everything working?" screen**: status of every permission (notifications, usage access, accessibility, battery) with a fix button for each

## Build phases

| Phase | Scope | Status |
|---|---|---|
| 1 | App base, Today dashboard, water tracking and smart reminders, settings, welcome setup | ✅ Done |
| 2 | Screen time + sleep guess (Usage access), restart-proof reminders, battery check | Next |
| 3 | Per-app blocking (strict/gentle/free), eye rest, "phone down" challenges, app lock, emergency contact, "Is everything working?" screen | |
| 4 | Medicine and refills, doctor visits, meals, steps, weight | |
| 5 | Work and personal tasks, daily habits and streaks, focus timer, mood | |
| 6 | Morning plan, night report, health score, weekly goals, calendar, journal, badges, quiet hours, night mode, widget, backup | |

## Later (optional)

- AI chat assistant (needs internet and a small cost per use)
- Smartwatch sleep and steps via Health Connect
- Hindi language
- Family or partner sharing (needs internet and accounts)

## Not planned

- Calorie counting (too much typing every day)
- Ads, accounts or logins
