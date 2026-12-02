import { router } from 'expo-router';
import { Check, Footprints, Pill, Plus, Stethoscope, Trash2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { ProgressRing } from './ProgressRing';
import { Button, Card, Row, SectionTitle, Stepper, T, Toggle } from './ui';
import { AysaSteps } from '../../modules/aysa-usage/steps';
import { bmi, bmiLabel, daysLeft, dosesToday, weightTrend } from '../lib/health';
import { refreshSteps } from '../lib/healthSync';
import { addDays, aysaDayKey, clockToMinutes, dayKey, formatClock, minutesToClock } from '../lib/schedule';
import { useAysa } from '../store/useAysa';
import { useHealth, type MealName } from '../store/useHealth';
import { radius, space, type } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';
import { canPick, pickClock } from '../lib/pickers';

function useToday() {
  const s = useAysa((st) => st.settings);
  return aysaDayKey(new Date(), s.wakeTime, s.sleepTime);
}

// ---------- Medicine ----------

export function MedicineSection() {
  const { c } = useTheme();
  const medicines = useHealth((s) => s.medicines);
  const doses = useHealth((s) => s.doses);
  const takeDose = useHealth((s) => s.takeDose);
  const day = useToday();
  const items = dosesToday(medicines, doses, day, new Date());
  const low = medicines.filter((m) => m.active && (daysLeft(m) ?? 99) <= 3);

  return (
    <>
      <Button label="Add a medicine" icon={<Plus color={c.onBrand} size={18} strokeWidth={2} />} onPress={() => router.push({ pathname: '/health-edit', params: { kind: 'medicine' } })} />
      {low.map((m) => (
        <Card key={m.id} style={[styles.inline, { borderColor: c.sun }]}>
          <Pill color={c.priorityHigh} size={20} strokeWidth={1.75} />
          <T v="body" style={{ flex: 1 }}>
            {m.name}: {daysLeft(m)! <= 0 ? 'none left' : `${daysLeft(m)} ${daysLeft(m) === 1 ? 'day' : 'days'} left`}. Buy a refill.
          </T>
        </Card>
      ))}
      {items.length === 0 ? (
        <Card style={styles.empty}>
          <Pill color={c.brand} size={26} strokeWidth={1.75} />
          <T v="body" color={c.muted} style={{ flex: 1 }}>
            Add your tablets, syrups or vitamins with their times. Aysa reminds you, asks again after 30 minutes if you forget, and warns before you run out.
          </T>
        </Card>
      ) : (
        <>
          <SectionTitle>Today</SectionTitle>
          <Card style={{ paddingVertical: 0 }}>
            {items.map((it, i) => (
              <View key={`${it.med.id}${it.time}`} style={[styles.row, i < items.length - 1 && { borderBottomWidth: 1, borderBottomColor: c.line }]}>
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: it.taken }}
                  accessibilityLabel={`${it.med.name} at ${formatClock(it.time)}`}
                  onPress={() => takeDose(it.med.id, day, it.time, !it.taken)}
                  hitSlop={10}
                  style={[styles.check, { borderColor: it.taken ? c.brand : c.muted, backgroundColor: it.taken ? c.brand : 'transparent' }]}
                >
                  {it.taken ? <Check color={c.onBrand} size={16} strokeWidth={3} /> : null}
                </Pressable>
                <Pressable style={{ flex: 1, minWidth: 0 }} onPress={() => router.push({ pathname: '/health-edit', params: { kind: 'medicine', id: it.med.id } })}>
                  <T v="task" color={it.taken ? c.muted : c.ink} style={it.taken ? { textDecorationLine: 'line-through' } : undefined}>
                    {it.med.name}
                  </T>
                  <T v="caption" color={it.missed ? c.priorityHigh : c.muted}>
                    {formatClock(it.time)} · {it.med.dose}
                    {it.med.food !== 'any' ? ` · ${it.med.food} food` : ''}
                    {it.missed ? ' · missed?' : ''}
                  </T>
                </Pressable>
              </View>
            ))}
          </Card>
          <T v="caption" color={c.muted}>
            Tick when taken. Tap a name to change the medicine, times or pills left.
          </T>
        </>
      )}
    </>
  );
}

// ---------- Meals ----------

const MEALS: { key: MealName; label: string }[] = [
  { key: 'breakfast', label: 'Breakfast' },
  { key: 'lunch', label: 'Lunch' },
  { key: 'dinner', label: 'Dinner' },
];

const MEAL_TIPS = [
  'Half your plate vegetables, a quarter dal or protein, a quarter roti or rice.',
  'Swap one sugary chai for green tea or plain water today.',
  'Fruit is a better evening snack than namkeen or biscuits.',
  'Eat slowly. It takes about 20 minutes to feel full.',
  'Add curd or buttermilk to lunch for easier digestion.',
];

export function MealsSection() {
  const { c } = useTheme();
  const meals = useHealth((s) => s.meals);
  const mealLog = useHealth((s) => s.mealLog);
  const setMeals = useHealth((s) => s.setMeals);
  const markMeal = useHealth((s) => s.markMeal);
  const day = useToday();
  const today = mealLog[day] ?? {};
  const tip = MEAL_TIPS[new Date().getDate() % MEAL_TIPS.length];

  return (
    <>
      <Card style={{ paddingVertical: 0 }}>
        {MEALS.map((m, i) => {
          const eaten = !!today[m.key];
          return (
            <View key={m.key} style={[styles.row, i < MEALS.length - 1 && { borderBottomWidth: 1, borderBottomColor: c.line }]}>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: eaten }}
                accessibilityLabel={`${m.label} eaten`}
                onPress={() => markMeal(day, m.key, !eaten)}
                hitSlop={10}
                style={[styles.check, { borderColor: eaten ? c.brand : c.muted, backgroundColor: eaten ? c.brand : 'transparent' }]}
              >
                {eaten ? <Check color={c.onBrand} size={16} strokeWidth={3} /> : null}
              </Pressable>
              <T v="task" style={{ flex: 1 }}>
                {m.label}
              </T>
              <Stepper
                label={`${m.label} time`}
                value={formatClock(meals.times[m.key])}
                onMinus={() => setMeals({ times: { ...meals.times, [m.key]: minutesToClock(clockToMinutes(meals.times[m.key]) - 30) } })}
                onPlus={() => setMeals({ times: { ...meals.times, [m.key]: minutesToClock(clockToMinutes(meals.times[m.key]) + 30) } })}
                onPressValue={
                  canPick ? () => pickClock(meals.times[m.key], `${m.label} time`).then((t) => t && setMeals({ times: { ...meals.times, [m.key]: t } })) : undefined
                }
              />
            </View>
          );
        })}
      </Card>
      <Card>
        <Row title="Meal reminders" hint="A nudge at each meal time" right={<Toggle label="Meal reminders" value={meals.enabled} onChange={(enabled) => setMeals({ enabled })} />} last />
      </Card>
      <Card style={[styles.inline, { backgroundColor: c.brandTint, borderColor: c.brandTint }]}>
        <T v="body" style={{ flex: 1 }}>
          {tip}
        </T>
      </Card>
    </>
  );
}

// ---------- Steps ----------

export function StepsSection() {
  const { c } = useTheme();
  const steps = useHealth((s) => s.steps);
  const goal = useHealth((s) => s.stepGoal);
  const setStepGoal = useHealth((s) => s.setStepGoal);
  const standReminder = useHealth((s) => s.standReminder);
  const setStandReminder = useHealth((s) => s.setStandReminder);
  const day = useToday();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const available = AysaSteps.available();

  useEffect(() => {
    AysaSteps.hasPermission().then((ok) => {
      setAllowed(ok);
      if (ok) refreshSteps().catch(() => {});
    });
  }, []);

  const today = steps.daily[day] ?? 0;
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(new Date(), i - 6);
    return { d, n: steps.daily[dayKey(d)] ?? 0 };
  });
  const max = Math.max(goal, ...week.map((w) => w.n));

  if (!available) {
    return (
      <Card style={styles.empty}>
        <Footprints color={c.brand} size={26} strokeWidth={1.75} />
        <T v="body" color={c.muted} style={{ flex: 1 }}>
          Step counting works in the installed Android app on phones with a step sensor.
        </T>
      </Card>
    );
  }

  return (
    <>
      {allowed === false ? (
        <Card style={{ gap: space[3] }}>
          <T v="body" color={c.muted}>
            Aysa needs permission to read your phone’s step counter.
          </T>
          <Button
            label="Allow step counting"
            onPress={async () => {
              const ok = await AysaSteps.requestPermission();
              setAllowed(ok);
              if (ok) refreshSteps().catch(() => {});
            }}
          />
        </Card>
      ) : null}
      <Card style={{ alignItems: 'center', gap: space[3] }}>
        <ProgressRing size={180} stroke={14} progress={today / goal}>
          <T v="display">{today.toLocaleString('en-IN')}</T>
          <T v="caption" color={c.muted}>
            of {goal.toLocaleString('en-IN')} steps
          </T>
        </ProgressRing>
        <T v="body" color={c.muted}>
          About {(today * 0.00075).toFixed(1)} km · counted since Aysa was installed, updated every 15 minutes
        </T>
      </Card>
      <SectionTitle>Last 7 days</SectionTitle>
      <Card>
        <View style={styles.chart}>
          {week.map((w, i) => (
            <View key={i} style={styles.barCol} accessibilityLabel={`${w.d.toLocaleDateString(undefined, { weekday: 'long' })}: ${w.n} steps`}>
              <T v="caption" color={c.muted}>
                {w.n >= 1000 ? `${(w.n / 1000).toFixed(1)}k` : w.n}
              </T>
              <View style={[styles.track, { backgroundColor: c.brandTint }]}>
                <View style={{ height: Math.max(4, (w.n / max) * 100), backgroundColor: w.n >= goal ? c.brand : c.muted, opacity: w.n >= goal ? 1 : 0.55, borderRadius: radius.sm }} />
              </View>
              <T v="label" color={i === 6 ? c.brand : c.muted} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                {i === 6 ? 'Today' : w.d.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 3)}
              </T>
            </View>
          ))}
        </View>
      </Card>
      <Card>
        <Row
          title="Daily goal"
          right={<Stepper label="step goal" value={goal.toLocaleString('en-IN')} onMinus={() => setStepGoal(Math.max(1000, goal - 1000))} onPlus={() => setStepGoal(Math.min(30000, goal + 1000))} />}
        />
        <Row
          title="Stand-up reminder"
          hint="After an hour of sitting, 9 AM to 9 PM"
          right={<Toggle label="Stand-up reminder" value={standReminder} onChange={setStandReminder} />}
          last
        />
      </Card>
    </>
  );
}

// ---------- Weight ----------

export function WeightSection() {
  const { c } = useTheme();
  const weights = useHealth((s) => s.weights);
  const heightCm = useHealth((s) => s.heightCm);
  const addWeight = useHealth((s) => s.addWeight);
  const deleteWeight = useHealth((s) => s.deleteWeight);
  const setHeight = useHealth((s) => s.setHeight);
  const [kg, setKg] = useState('');
  const [h, setH] = useState(heightCm ? String(heightCm) : '');
  const tr = weightTrend(weights, new Date());
  const b = tr && heightCm ? bmi(tr.latest, heightCm) : null;
  const recent = [...weights].reverse().slice(0, 12);
  const minW = Math.min(...weights.map((w) => w.kg));
  const maxW = Math.max(...weights.map((w) => w.kg));

  const save = () => {
    const v = Number(kg.replace(',', '.'));
    if (!isFinite(v) || v < 20 || v > 300) return;
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    addWeight({ date: d.getTime(), kg: Math.round(v * 10) / 10 });
    setKg('');
  };

  return (
    <>
      <Card style={{ gap: space[2] }}>
        {tr ? (
          <>
            <T v="caption" color={c.muted}>
              LATEST
            </T>
            <T v="display">{tr.latest} kg</T>
            <T v="body" color={c.muted}>
              {tr.change30 === 0 ? 'No change in the last month' : `${tr.change30 > 0 ? '+' : ''}${tr.change30} kg in the last month`}
              {b ? ` · BMI ${b} (${bmiLabel(b)})` : ''}
            </T>
          </>
        ) : (
          <T v="body" color={c.muted}>
            Weigh yourself once a week, same time of day, and log it here.
          </T>
        )}
        <View style={styles.inline}>
          <TextInput
            accessibilityLabel="Weight in kg"
            value={kg}
            onChangeText={setKg}
            keyboardType="decimal-pad"
            placeholder="Today’s weight, kg"
            placeholderTextColor={c.muted}
            style={[type.task, styles.input, { flex: 1, minWidth: 0, color: c.ink, borderColor: c.line }]}
          />
          <Button label="Save" onPress={save} disabled={!kg} />
        </View>
      </Card>
      {weights.length > 1 ? (
        <>
          <SectionTitle>History</SectionTitle>
          <Card style={{ paddingVertical: 0 }}>
            {recent.map((w, i) => (
              <View key={w.date} style={[styles.row, i < recent.length - 1 && { borderBottomWidth: 1, borderBottomColor: c.line }]}>
                <T v="task" style={{ width: 96 }}>
                  {new Date(w.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
                </T>
                <View style={{ flex: 1, height: 8, borderRadius: radius.pill, backgroundColor: c.brandTint, overflow: 'hidden' }}>
                  <View style={{ width: `${maxW === minW ? 100 : 20 + ((w.kg - minW) / (maxW - minW)) * 80}%`, height: '100%', backgroundColor: c.brand }} />
                </View>
                <T v="task" style={{ width: 64, textAlign: 'right' }}>
                  {w.kg}
                </T>
                <Pressable accessibilityRole="button" accessibilityLabel="Delete weight" hitSlop={10} onPress={() => deleteWeight(w.date)}>
                  <Trash2 color={c.muted} size={16} strokeWidth={1.75} />
                </Pressable>
              </View>
            ))}
          </Card>
        </>
      ) : null}
      <Card style={styles.inline}>
        <T v="task" style={{ flex: 1 }}>
          Height (for BMI)
        </T>
        <TextInput
          accessibilityLabel="Height in cm"
          value={h}
          onChangeText={setH}
          onEndEditing={() => setHeight(Number(h) || 0)}
          onBlur={() => setHeight(Number(h) || 0)}
          keyboardType="number-pad"
          placeholder="cm"
          placeholderTextColor={c.muted}
          style={[type.task, styles.input, { width: 90, color: c.ink, borderColor: c.line, textAlign: 'right' }]}
        />
      </Card>
    </>
  );
}

// ---------- Doctor ----------

export function DoctorSection() {
  const { c } = useTheme();
  const appointments = useHealth((s) => s.appointments);
  const [now] = useState(() => Date.now());
  const upcoming = appointments.filter((a) => a.date > now - 2 * 60 * 60_000);
  const past = appointments.filter((a) => a.date <= now - 2 * 60 * 60_000).slice(-5).reverse();
  const row = (a: (typeof appointments)[number], i: number, n: number) => (
    <Pressable
      key={a.id}
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/health-edit', params: { kind: 'appointment', id: a.id } })}
      style={[styles.row, i < n - 1 && { borderBottomWidth: 1, borderBottomColor: c.line }]}
    >
      <Stethoscope color={c.brand} size={20} strokeWidth={1.75} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <T v="task">{a.title}</T>
        <T v="caption" color={c.muted}>
          {new Date(a.date).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
          {a.note ? ` · ${a.note}` : ''}
        </T>
      </View>
    </Pressable>
  );
  return (
    <>
      <Button label="Add a doctor visit" icon={<Plus color={c.onBrand} size={18} strokeWidth={2} />} onPress={() => router.push({ pathname: '/health-edit', params: { kind: 'appointment' } })} />
      {upcoming.length ? (
        <Card style={{ paddingVertical: 0 }}>{upcoming.map((a, i) => row(a, i, upcoming.length))}</Card>
      ) : (
        <Card style={styles.empty}>
          <Stethoscope color={c.brand} size={26} strokeWidth={1.75} />
          <T v="body" color={c.muted} style={{ flex: 1 }}>
            Add checkups, dentist visits or lab tests. Aysa reminds you the evening before and 2 hours before.
          </T>
        </Card>
      )}
      {past.length ? (
        <>
          <SectionTitle>Past visits</SectionTitle>
          <Card style={{ paddingVertical: 0 }}>{past.map((a, i) => row(a, i, past.length))}</Card>
        </>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[3], minHeight: 56 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  empty: { flexDirection: 'row', gap: space[3], alignItems: 'flex-start' },
  check: { width: 24, height: 24, borderRadius: radius.sm, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  input: { borderWidth: 1, borderRadius: radius.md, padding: space[3] },
  chart: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: space[1] },
  barCol: { flex: 1, alignItems: 'center', gap: space[1] },
  track: { width: 20, height: 100, borderRadius: radius.sm, justifyContent: 'flex-end', overflow: 'hidden' },
});
