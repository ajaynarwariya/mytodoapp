import { Card, Chips, Row, Stepper } from './ui';
import { clockToMinutes, formatClock, minutesToClock } from '../lib/schedule';
import { useAysa } from '../store/useAysa';
import { canPick, pickClock } from '../lib/pickers';

const STEP = 15;

/** Wake-up time, bedtime and water goal. Shared by Welcome and Settings. */
export function RoutineFields() {
  const s = useAysa((st) => st.settings);
  const update = useAysa((st) => st.updateSettings);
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
        hint={`${((s.waterGoal * s.glassMl) / 1000).toFixed(1)} L a day`}
        right={
          <Stepper
            label="water goal"
            value={`${s.waterGoal} glasses`}
            onMinus={() => update({ waterGoal: Math.max(1, s.waterGoal - 1) })}
            onPlus={() => update({ waterGoal: Math.min(20, s.waterGoal + 1) })}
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
      onChange={(glassMl) => update({ glassMl })}
    />
  );
}

export function IntervalChips() {
  const s = useAysa((st) => st.settings);
  const update = useAysa((st) => st.updateSettings);
  return (
    <Chips
      options={[
        { label: '45 min', value: 45 },
        { label: '1 hour', value: 60 },
        { label: '1½ hours', value: 90 },
        { label: '2 hours', value: 120 },
        { label: '3 hours', value: 180 },
      ]}
      value={s.waterIntervalMin}
      onChange={(waterIntervalMin) => update({ waterIntervalMin })}
    />
  );
}
