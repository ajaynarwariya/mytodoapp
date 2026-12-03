import { Card, Chips, Row, Stepper, T } from './ui';
import { autoWaterGap, clockToMinutes, formatClock, formatGap, minutesToClock, waterGapMin } from '../lib/schedule';
import { useTheme } from '../theme/useTheme';
import { askNumber } from './NumberPrompt';
import { useAysa } from '../store/useAysa';
import { canPick, pickClock } from '../lib/pickers';

const STEP = 15;
const MAX_LITRES = 10;

/** Litres a day for a goal in glasses. */
export const goalLitres = (glasses: number, glassMl: number) => (glasses * glassMl) / 1000;
/** Glasses needed for `litres` with this glass size. */
export const glassesFor = (litres: number, glassMl: number) => Math.max(1, Math.round((litres * 1000) / glassMl));
const fmtL = (l: number) => `${Number(l.toFixed(2))} L`;

/** Wake-up time, bedtime and water goal. Shared by Welcome and Settings. */
export function RoutineFields() {
  const s = useAysa((st) => st.settings);
  const update = useAysa((st) => st.updateSettings);
  // Goal moves in half litres; it is stored as glasses of the chosen size.
  const changeLitres = (by: number) => {
    const now = goalLitres(s.waterGoal, s.glassMl);
    const next = Math.min(MAX_LITRES, Math.max(0.5, Math.round((now + by) * 2) / 2));
    update({ waterGoal: glassesFor(next, s.glassMl) });
  };
  const shift = (key: 'wakeTime' | 'sleepTime', by: number) =>
    update({ [key]: minutesToClock(clockToMinutes(s[key]) + by) });

  return (
    <Card style={{ paddingVertical: 0 }}>
      <Row
        title="I wake up at"
        right={
          <Stepper
            label="wake-up time"
            value={formatClock(s.wakeTime)}
            onMinus={() => shift('wakeTime', -STEP)}
            onPlus={() => shift('wakeTime', STEP)}
            onPressValue={canPick ? () => pickClock(s.wakeTime, 'I wake up at').then((t) => t && update({ wakeTime: t })) : undefined}
          />
        }
      />
      <Row
        title="I go to sleep at"
        hint="No reminders while you sleep"
        right={
          <Stepper
            label="bedtime"
            value={formatClock(s.sleepTime)}
            onMinus={() => shift('sleepTime', -STEP)}
            onPlus={() => shift('sleepTime', STEP)}
            onPressValue={canPick ? () => pickClock(s.sleepTime, 'I go to sleep at').then((t) => t && update({ sleepTime: t })) : undefined}
          />
        }
      />
      <Row
        title="Water goal"
        hint={`${s.waterGoal} glasses of ${s.glassMl} ml · a glass every ${formatGap(waterGapMin(s))}${
          goalLitres(s.waterGoal, s.glassMl) > 5 ? '. That’s a lot of water; check with a doctor first.' : ''
        }`}
        right={
          <Stepper
            label="water goal in litres"
            value={fmtL(goalLitres(s.waterGoal, s.glassMl))}
            onMinus={() => changeLitres(-0.5)}
            onPlus={() => changeLitres(0.5)}
            onPressValue={() =>
              askNumber({ title: 'Water a day', value: goalLitres(s.waterGoal, s.glassMl), min: 0.5, max: MAX_LITRES, unit: 'L', decimals: true }).then(
                (l) => l && update({ waterGoal: glassesFor(l, s.glassMl) }),
              )
            }
          />
        }
        last
      />
    </Card>
  );
}

export function GlassSizeChips() {
  const s = useAysa((st) => st.settings);
  const update = useAysa((st) => st.updateSettings);
  return (
    <Chips
      options={[150, 200, 250, 300, 500].map((v) => ({ label: `${v} ml`, value: v }))}
      value={s.glassMl}
      // A different glass keeps the same litres: 2 L is 8 glasses of 250 ml or 4 of 500 ml.
      onChange={(glassMl) => update({ glassMl, waterGoal: glassesFor(goalLitres(s.waterGoal, s.glassMl), glassMl) })}
    />
  );
}

export function IntervalChips() {
  const s = useAysa((st) => st.settings);
  const update = useAysa((st) => st.updateSettings);
  const { c } = useTheme();
  const auto = autoWaterGap(s.wakeTime, s.sleepTime, s.waterGoal);
  return (
    <>
      <Chips
        options={[
          { label: 'Auto', value: 0 },
          { label: '45 min', value: 45 },
          { label: '1 hour', value: 60 },
          { label: '1½ hours', value: 90 },
          { label: '2 hours', value: 120 },
          { label: '3 hours', value: 180 },
        ]}
        value={s.waterIntervalMin}
        onChange={(waterIntervalMin) => update({ waterIntervalMin })}
      />
      <T v="caption" color={c.muted}>
        {s.waterIntervalMin === 0
          ? `Auto: a glass every ${formatGap(auto)}, so ${fmtL(goalLitres(s.waterGoal, s.glassMl))} is spread from ${formatClock(s.wakeTime)} to ${formatClock(s.sleepTime)}.`
          : `Auto would be every ${formatGap(auto)} for your goal.`}
      </T>
    </>
  );
}
