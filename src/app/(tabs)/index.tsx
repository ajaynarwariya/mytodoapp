import { router, useFocusEffect } from 'expo-router';
import { ChevronRight, ListChecks, Lock, Pill, Settings, ShieldAlert, Smartphone, Sparkles, Wallet } from 'lucide-react-native';
import { useCallback, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ProgressRing } from '../../components/ProgressRing';
import { SleepCard } from '../../components/SleepCard';
import { collectDay } from '../../lib/daily';
import { biggestGap, healthScore, tipFor as scoreTip, type DayData } from '../../lib/insights';
import { Card, Screen, SectionTitle, T } from '../../components/ui';
import { WaterCard } from '../../components/WaterCard';
import { formatINR, monthKey, spentOn, summarize } from '../../lib/money/money';
import { countUnlocks, formatDuration } from '../../lib/phone';
import { aysaDayKey, greeting } from '../../lib/schedule';
import { tipFor } from '../../lib/tips';
import { dayRange, useDayUsage, usePhoneStatus } from '../../lib/usePhone';
import { updateWidget } from '../../lib/widget';
import { glassesToday } from '../../lib/water';
import { useAysa } from '../../store/useAysa';
import { useMoney } from '../../store/useMoney';
import { radius, space } from '../../theme/tokens';
import { useTheme } from '../../theme/useTheme';

export default function Today() {
  const { c } = useTheme();
  const settings = useAysa((s) => s.settings);
  const water = useAysa((s) => s.water);
  const now = new Date();
  const count = glassesToday(water, settings, now).length;
  const autostartDone = useAysa((s) => s.autostartDone);
  const { status } = usePhoneStatus();
  const usageAccess = !!status?.usageAccess;
  const { data: phone } = useDayUsage(0, usageAccess);
  const txs = useMoney((s) => s.txs);
  const budgets = useMoney((s) => s.budgets);
  const toReview = txs.filter((t) => !t.reviewed).length;
  const { from: dayFrom, to: dayTo } = dayRange(0);
  const spentToday = spentOn(txs, dayFrom, dayTo + 1);
  const month = summarize(txs, monthKey(now));
  const [day, setDay] = useState<DayData | null>(null);
  useFocusEffect(
    useCallback(() => {
      const s = useAysa.getState().settings;
      collectDay(aysaDayKey(new Date(), s.wakeTime, s.sleepTime))
        .then((d) => {
          setDay(d);
          updateWidget(d);
        })
        .catch(() => {});
    }, []),
  );
  const score = day ? healthScore(day) : null;
  const needsSetup =
    !!status?.native && (status.notifications !== 'granted' || !status.usageAccess || !status.batteryUnrestricted || !autostartDone);

  return (
    <Screen>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <T v="caption" color={c.muted}>
            {now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
          </T>
          <T v="display" accessibilityRole="header">
            {greeting(now)}
            {settings.name ? `, ${settings.name}` : ''}
          </T>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Settings"
          hitSlop={8}
          onPress={() => router.push('/settings')}
          style={styles.gear}
        >
          <Settings color={c.ink} size={24} strokeWidth={1.75} />
        </Pressable>
      </View>

      <Card style={[styles.tip, { backgroundColor: c.brandTint, borderColor: c.brandTint }]}>
        <Sparkles color={c.brand} size={20} strokeWidth={1.75} />
        <T v="body" style={{ flex: 1 }}>
          {tipFor(now, { glasses: count, goal: settings.waterGoal, sleepTime: settings.sleepTime })}
        </T>
      </Card>

      {needsSetup ? (
        <Pressable accessibilityRole="button" onPress={() => router.push('/setup')}>
          <Card style={[styles.tip, { borderColor: c.sun }]}>
            <ShieldAlert color={c.priorityHigh} size={22} strokeWidth={1.75} />
            <View style={{ flex: 1 }}>
              <T v="task">Finish phone setup</T>
              <T v="caption" color={c.muted}>
                A few settings keep reminders and tracking working
              </T>
            </View>
            <ChevronRight color={c.muted} size={20} strokeWidth={1.75} />
          </Card>
        </Pressable>
      ) : null}

      <Pressable accessibilityRole="button" accessibilityLabel="Open today's report" onPress={() => router.push('/report')}>
        <Card style={styles.tip}>
          <ProgressRing size={64} stroke={7} progress={(score?.score ?? 0) / 100}>
            <T v="task">{score?.score ?? '–'}</T>
          </ProgressRing>
          <View style={{ flex: 1 }}>
            <T v="title">Health score</T>
            <T v="body" color={c.muted}>
              {score?.score != null ? scoreTip(biggestGap(score.parts)) : 'Builds up as you log water, sleep and steps today.'}
            </T>
          </View>
          <ChevronRight color={c.muted} size={20} strokeWidth={1.75} />
        </Card>
      </Pressable>

      <WaterCard />

      <SleepCard usageAccess={usageAccess} />

      <Pressable accessibilityRole="button" onPress={() => router.navigate('/phone')}>
        <Card style={styles.tip}>
          <Smartphone color={c.brand} size={22} strokeWidth={1.75} />
          <View style={{ flex: 1 }}>
            <T v="title">Phone today</T>
            <T v="body" color={c.muted}>
              {!usageAccess
                ? 'See your screen time and which apps you use'
                : phone
                  ? `${formatDuration(phone.totalMs)} · ${countUnlocks(phone.events, dayRange(0).from, dayRange(0).to)} unlocks${phone.apps[0] ? ` · most: ${phone.apps[0].label}` : ''}`
                  : 'Loading…'}
            </T>
          </View>
          <ChevronRight color={c.muted} size={20} strokeWidth={1.75} />
        </Card>
      </Pressable>

      <Pressable accessibilityRole="button" onPress={() => router.navigate('/money')}>
        <Card style={styles.tip}>
          <Wallet color={c.brand} size={22} strokeWidth={1.75} />
          <View style={{ flex: 1 }}>
            <T v="title">Money today</T>
            <T v="body" color={c.muted}>
              Spent {formatINR(spentToday)}
              {budgets.monthly > 0
                ? ` · ${formatINR(Math.max(0, budgets.monthly - month.spent))} left this month`
                : ` · ${formatINR(month.spent)} this month`}
              {toReview ? ` · ${toReview} to check` : ''}
            </T>
          </View>
          <ChevronRight color={c.muted} size={20} strokeWidth={1.75} />
        </Card>
      </Pressable>

      <SectionTitle>Coming next</SectionTitle>
      <Card style={{ paddingVertical: 0 }}>
        <Soon
          icon={<Wallet color={c.muted} size={22} strokeWidth={1.75} />}
          title="Bills, savings goals, lend & borrow"
          hint="Rent and EMI reminders, subscriptions, who owes whom · next"
        />
        <Soon
          icon={<Pill color={c.muted} size={22} strokeWidth={1.75} />}
          title="Medicine, meals & steps"
          hint="Reminders with a Taken button, daily steps"
        />
        <Soon
          icon={<ListChecks color={c.muted} size={22} strokeWidth={1.75} />}
          title="Tasks & habits"
          hint="Work and personal tasks, streaks, focus timer"
        />
        <Soon
          icon={<Lock color={c.muted} size={22} strokeWidth={1.75} />}
          title="App limits & blocking"
          hint="Strict, gentle or free per app · last phase"
          last
        />
      </Card>
    </Screen>
  );
}

function Soon({ icon, title, hint, last }: { icon: ReactNode; title: string; hint: string; last?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={[styles.soon, !last && { borderBottomWidth: 1, borderBottomColor: c.line }]}>
      <View style={[styles.soonIcon, { backgroundColor: c.surface }]}>{icon}</View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T v="task">{title}</T>
        <T v="caption" color={c.muted}>
          {hint}
        </T>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: space[3] },
  gear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  tip: { flexDirection: 'row', gap: space[3], alignItems: 'flex-start' },
  soon: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[3] },
  soonIcon: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
