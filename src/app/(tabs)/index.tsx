import { router, useFocusEffect } from 'expo-router';
import { ChevronRight, Phone, Settings, ShieldAlert, Smartphone, Wallet } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { ProgressRing } from '../../components/ProgressRing';
import { SleepCard } from '../../components/SleepCard';
import { TaskIcon } from '../../components/TaskIcon';
import { collectDay } from '../../lib/daily';
import { biggestGap, healthScore, tipFor as scoreTip, type DayData } from '../../lib/insights';
import { Card, Screen, T } from '../../components/ui';
import { WaterCard } from '../../components/WaterCard';
import { formatINR, monthKey, spentOn, summarize } from '../../lib/money/money';
import { countUnlocks, formatDuration } from '../../lib/phone';
import { aysaDayKey, dayKey, greeting, isAwake } from '../../lib/schedule';
import { DaySky, skyIsDark } from '../../components/DaySky';
import { Nova } from '../../components/Nova';
import { formatLeft, skyFor } from '../../lib/sky';
import { tipFor } from '../../lib/tips';
import { dayRange, useDayUsage, usePhoneStatus } from '../../lib/usePhone';
import { updateWidget } from '../../lib/widget';
import { glassesToday } from '../../lib/water';
import { useAysa } from '../../store/useAysa';
import { useBlock } from '../../store/useBlock';
import { usePlan } from '../../store/usePlan';
import { taskIcon, tasksForToday } from '../../lib/plan';
import { useMoney } from '../../store/useMoney';
import { space } from '../../theme/tokens';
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
  const tasks = usePlan((s) => s.tasks);
  const [todayStart] = useState(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  });
  const openTasks = tasksForToday(tasks, dayKey(new Date(todayStart)), todayStart).filter((t) => !t.done);
  const contactName = useBlock((s) => s.contactName);
  const contactPhone = useBlock((s) => s.contactPhone);
  const sky = skyFor(now, settings.wakeTime, settings.sleepTime);
  const skyInk = skyIsDark(sky.phase) ? '#ffffff' : '#16163a';
  const needsSetup =
    !!status?.native && (status.notifications !== 'granted' || !status.usageAccess || !status.batteryUnrestricted || !autostartDone);

  return (
    <Screen>
      <DaySky phase={sky.phase} progress={sky.progress}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <T v="caption" color={skyInk} style={{ opacity: 0.85 }}>
              {now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
            </T>
            <T v="display" accessibilityRole="header" color={skyInk}>
              {greeting(now)}
              {settings.name ? `, ${settings.name}` : ''}
            </T>
            <T v="label" color={skyInk} style={{ opacity: 0.9, marginTop: 2 }}>
              {sky.phase === 'night'
                ? `Sleep well · wake-up in ${formatLeft(sky.leftMs)}`
                : `${formatLeft(sky.leftMs)} of your day left`}
            </T>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Settings"
            hitSlop={8}
            onPress={() => router.push('/settings')}
            style={styles.gear}
          >
            <Settings color={skyInk} size={24} strokeWidth={1.75} />
          </Pressable>
        </View>
      </DaySky>

      <Card style={[styles.tip, { backgroundColor: c.brandTint, borderColor: c.brandTint }]}>
        <Nova size={52} mood={isAwake(now, settings.wakeTime, settings.sleepTime) ? 'happy' : 'sleepy'} />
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

      <Pressable accessibilityRole="button" onPress={() => router.navigate('/plan')}>
        <Card style={{ gap: space[2] }}>
          <View style={styles.headRow}>
            <T v="title" style={{ flex: 1 }}>
              Today’s tasks
            </T>
            <ChevronRight color={c.muted} size={20} strokeWidth={1.75} />
          </View>
          {openTasks.length === 0 ? (
            <T v="body" color={c.muted}>
              Nothing left. Add tasks in Plan.
            </T>
          ) : (
            openTasks.slice(0, 3).map((t) => (
              <View key={t.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
                <TaskIcon {...taskIcon(t)} size={26} />
                <T v="body" numberOfLines={1} style={{ flex: 1 }}>
                  {t.title}
                  {t.priority === 'high' ? ' · High' : ''}
                </T>
              </View>
            ))
          )}
          {openTasks.length > 3 ? (
            <T v="caption" color={c.muted}>
              +{openTasks.length - 3} more
            </T>
          ) : null}
        </Card>
      </Pressable>

      {contactPhone ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`Call ${contactName || 'emergency contact'}`} onPress={() => Linking.openURL(`tel:${contactPhone}`)}>
          <Card style={styles.tip}>
            <Phone color={c.brand} size={22} strokeWidth={1.75} />
            <T v="task" style={{ flex: 1 }}>
              Call {contactName || 'my emergency contact'}
            </T>
            <ChevronRight color={c.muted} size={20} strokeWidth={1.75} />
          </Card>
        </Pressable>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  headRow: { flexDirection: 'row', alignItems: 'center' },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: space[3] },
  gear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  tip: { flexDirection: 'row', gap: space[3], alignItems: 'flex-start' },
});
