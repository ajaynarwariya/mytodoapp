# Aysa: requirements

Aysa is a personal health, money and work assistant for one person's Android phone. It watches over water, sleep, phone use, expenses, medicine, meals, steps, mood and work, and reminds and guides at the right moment. All data stays on the phone.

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

## Money

Payments are made by UPI (GPay, PhonePe, Paytm), cash, debit/credit card and net banking. Currency: ₹ (INR).

### Getting expenses in
- **Auto-add from bank SMS**: Aysa reads bank and UPI debit/credit SMS on the phone (never sent anywhere), pulls out amount, merchant, payment method and date, and asks only to confirm the category. Learns categories from past choices (e.g. Swiggy → Food).
- Duplicate protection: the same payment from SMS and manual entry is merged
- **Quick manual add** for cash: amount → category → done in about 3 seconds
- Optional bill photo kept with an expense
- Needs Android SMS permission (fine for a personal APK; the Play Store restricts it)

### Core
- Expenses and income: amount, category, note, date, payment method (UPI / cash / card / net banking)
- Categories: Food, Groceries, Travel, Bills, Shopping, Health, Rent, Fuel, Entertainment, Other, plus custom ones
- Monthly budget, overall and per category
- Budget alerts, e.g. "80% of Food budget used, 10 days left"
- Today and month summary: spent, earned, budget left
- Charts: spending by category; this month vs last month
- Search and filter (e.g. "Swiggy this month"); export to Excel/CSV

### Bills and subscriptions
- Rent, electricity, phone recharge, EMI, credit card due dates with reminders
- Subscriptions (Netflix, Spotify…) with monthly total and "renews tomorrow" alert

### Savings goals
- e.g. "New phone ₹30,000 by March", with progress and how much to save per month

### Lend and borrow
- Who owes you and whom you owe, with amounts, dates and a reminder to settle

### Money in the assistant
- Today screen card: "Spent today ₹450 · Budget left ₹8,200"
- Tips such as "Food delivery ₹3,200 this month, ₹900 more than last month"
- Today's spending in the night report; patterns across health and money (e.g. less sleep → more food orders)
- Protected by the app lock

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
| 2 | Screen time + sleep guess (Usage access), eye rest, restart-proof reminders, battery check | ✅ Built |
| 3 | 💰 Money core: bank SMS auto-add, manual add, categories, budgets and alerts, charts, search, export; app lock; "Is everything working?" screen | ✅ Built |
| 4 | 💰 Bills and subscriptions, savings goals, lend and borrow | ✅ Built |
| 5 | Medicine and refills, doctor visits, meals, steps, weight | ✅ Built |
| 6 | Work and personal tasks, daily habits and streaks, "phone down" challenges, focus timer, mood | ✅ Built |
| 7 | Morning plan, night report, health score, weekly goals, calendar, journal, badges, quiet hours, night mode, widget, backup | ✅ Built |
| 8 (last) | Per-app blocking (strict/gentle/free), bedtime and focus blocking, emergency unlock, strict mode, emergency contact | ✅ Built |

Blocking comes last on purpose: by then there are weeks of real screen-time data to choose sensible limits from.

## Later (optional)

- AI chat assistant (needs internet and a small cost per use)
- Smartwatch sleep and steps via Health Connect
- Hindi language
- Family or partner sharing (needs internet and accounts)

## Not planned

- Calorie counting (too much typing every day)
- Ads, accounts or logins
