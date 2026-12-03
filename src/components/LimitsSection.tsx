import Constants from 'expo-constants';
import { Image, StyleSheet, View } from 'react-native';
import { useState } from 'react';

import { askNumber } from './NumberPrompt';
import { Button, Card, Chips, Row, SectionTitle, Stepper, T, Toggle } from './ui';
import type { AppUsage } from '../../modules/aysa-usage';
import { AysaBlocker, blockerAvailable } from '../../modules/aysa-usage/blocker';
import { canBeStrict, type AppMode, type BlockRules } from '../lib/blocking';
import { formatDuration } from '../lib/phone';
import { phoneBrand, useAppIcon } from '../lib/usePhone';
import { STRICT_OFF_WAIT_MS, useBlock } from '../store/useBlock';
import { radius, space } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';

const OWN_PKG = Constants.expoConfig?.android?.package ?? 'com.ajaynarwariya.aysa';

export function LimitsSection({ apps, serviceOn, onRefresh }: { apps: AppUsage[]; serviceOn: boolean; onRefresh: () => void }) {
  const { c } = useTheme();
  const rules = useBlock((s) => s.rules);
  const pending = useBlock((s) => s.pending);
  const strictMode = useBlock((s) => s.strictMode);
  const strictOffAt = useBlock((s) => s.strictOffAt);
  const { change, cancelPending, setStrictMode, requestStrictOff } = useBlock.getState();
  const [note, setNote] = useState('');
  const unlocks = AysaBlocker.unlocksUsedToday();

  const apply = (next: BlockRules) => {
    const now = change(next);
    setNote(now ? '' : 'Strict mode is on: this looser setting starts tomorrow.');
  };
  const setApp = (pkg: string, patch: Partial<{ mode: AppMode; limit: number }>) => {
    const cur = rules.apps[pkg] ?? { mode: 'free' as AppMode, limit: 60 };
    apply({ ...rules, apps: { ...rules.apps, [pkg]: { ...cur, ...patch } } });
  };

  // Apps used today, plus any app that already has a rule.
  const listed = [...apps.map((a) => a.packageName), ...Object.keys(rules.apps).filter((p) => !apps.some((a) => a.packageName === p))];
  const usageOf = (pkg: string) => apps.find((a) => a.packageName === pkg);

  if (!blockerAvailable) {
    return (
      <Card>
        <T v="body" color={c.muted}>
          App limits and blocking work in the installed Android app.
        </T>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <Row
          title="App limits"
          hint={rules.enabled ? 'On' : 'Off: no app is limited'}
          right={<Toggle label="App limits" value={rules.enabled} onChange={(v) => apply({ ...rules, enabled: v })} />}
          last
        />
      </Card>

      {rules.enabled && !serviceOn ? (
        <Card style={{ gap: space[3], borderColor: c.sun }}>
          <T v="title">One more step for Strict apps</T>
          <T v="body" color={c.muted}>
            To pause Strict apps, Android needs you to switch Aysa on under Accessibility. Open it, tap{' '}
            <T v="body" style={{ fontFamily: 'PlusJakartaSans_700Bold' }}>
              Downloaded apps → Aysa app limits
            </T>{' '}
            and turn it on. Aysa only sees which app is open, never what is on screen.
          </T>
          <Button
            label="Open Accessibility settings"
            onPress={() => {
              AysaBlocker.openAccessibilitySettings();
              setTimeout(onRefresh, 1500);
            }}
          />
          {phoneBrand() === 'xiaomi' ? (
            <Button kind="outline" label="Xiaomi: allow pop-up windows" onPress={() => AysaBlocker.openXiaomiPopupPermission()} />
          ) : null}
        </Card>
      ) : null}

      {pending ? (
        <Card style={{ gap: space[2], borderColor: c.sun }}>
          <T v="body">Looser limits are waiting and start tomorrow (strict mode).</T>
          <View style={{ alignSelf: 'flex-start' }}>
            <Button kind="text" label="Keep today’s limits instead" onPress={cancelPending} />
          </View>
        </Card>
      ) : null}
      {note ? (
        <T v="body" color={c.priorityMedium}>
          {note}
        </T>
      ) : null}

      {rules.enabled ? (
        <>
          <Card>
            <Row
              title="Pause Strict apps at bedtime"
              hint="From your bedtime until you wake up"
              right={<Toggle label="Bedtime blocking" value={rules.bedtimeBlock} onChange={(v) => apply({ ...rules, bedtimeBlock: v })} />}
            />
            <Row
              title="Pause Strict apps during focus"
              hint="While the focus timer runs"
              right={<Toggle label="Focus blocking" value={rules.focusBlock} onChange={(v) => apply({ ...rules, focusBlock: v })} />}
            />
            <Row
              title="Strict mode"
              hint={
                strictOffAt
                  ? `Turns off at ${new Date(strictOffAt + STRICT_OFF_WAIT_MS).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`
                  : 'Looser limits wait until tomorrow; turning it off takes 5 minutes'
              }
              right={
                <Toggle
                  label="Strict mode"
                  value={strictMode && !strictOffAt}
                  onChange={(v) => (v ? setStrictMode(true) : strictMode ? requestStrictOff() : setStrictMode(false))}
                />
              }
              last
            />
            <T v="caption" color={c.muted}>
              Emergency unlocks used today: {unlocks} of 3. Each one waits 60 seconds, then opens the app for 5 minutes.
            </T>
          </Card>

          <SectionTitle>Your apps</SectionTitle>
          <T v="caption" color={c.muted} style={{ marginTop: -space[3] }}>
            Strict: paused at the limit. Gentle: a reminder at the limit. Free: no limit.
          </T>
          <Card style={{ paddingVertical: 0 }}>
            {listed.length === 0 ? (
              <T v="body" color={c.muted} style={{ paddingVertical: space[4] }}>
                Apps you use today appear here.
              </T>
            ) : (
              listed.slice(0, 30).map((pkg, i) => (
                <AppLimitRow
                  key={pkg}
                  pkg={pkg}
                  usage={usageOf(pkg)}
                  rule={rules.apps[pkg]}
                  last={i === Math.min(listed.length, 30) - 1}
                  onChange={(patch) => setApp(pkg, patch)}
                />
              ))
            )}
          </Card>
        </>
      ) : null}
    </>
  );
}

function AppLimitRow({
  pkg,
  usage,
  rule,
  last,
  onChange,
}: {
  pkg: string;
  usage?: AppUsage;
  rule?: { mode: AppMode; limit: number };
  last: boolean;
  onChange: (patch: Partial<{ mode: AppMode; limit: number }>) => void;
}) {
  const { c } = useTheme();
  const icon = useAppIcon(pkg);
  const mode = rule?.mode ?? 'free';
  const limit = rule?.limit ?? 60;
  const strictOk = canBeStrict(pkg, OWN_PKG);
  const used = usage?.totalMs ?? 0;
  const over = mode !== 'free' && limit > 0 && used >= limit * 60_000;
  return (
    <View style={[styles.row, !last && { borderBottomWidth: 1, borderBottomColor: c.line }]}>
      <View style={styles.head}>
        {icon ? <Image source={{ uri: icon }} style={styles.icon} accessibilityIgnoresInvertColors /> : <View style={[styles.icon, { backgroundColor: c.brandTint }]} />}
        <View style={{ flex: 1, minWidth: 0 }}>
          <T v="task" numberOfLines={1}>
            {usage?.label ?? pkg}
          </T>
          <T v="caption" color={over ? c.priorityHigh : c.muted}>
            {formatDuration(used)} today{mode !== 'free' && limit ? ` of ${limit} min` : ''}
            {!strictOk ? ' · always allowed' : ''}
          </T>
        </View>
      </View>
      <Chips<AppMode>
        options={[
          ...(strictOk ? [{ label: 'Strict', value: 'strict' as AppMode }] : []),
          { label: 'Gentle', value: 'gentle' },
          { label: 'Free', value: 'free' },
        ]}
        value={mode}
        onChange={(m) => onChange({ mode: m, limit })}
      />
      {mode !== 'free' ? (
        <View style={styles.head}>
          <T v="body" style={{ flex: 1 }}>
            Daily limit
          </T>
          <Stepper
            label={`${usage?.label ?? pkg} limit`}
            value={limit === 0 ? 'Only bed/focus' : formatDuration(limit * 60_000)}
            onMinus={() => onChange({ limit: Math.max(0, limit - 15) })}
            onPlus={() => onChange({ limit: Math.min(600, limit + 15) })}
            onPressValue={() =>
              askNumber({ title: `Daily limit for ${usage?.label ?? 'this app'}`, value: limit || 15, min: 1, max: 600, unit: 'minutes' }).then(
                (n) => n != null && onChange({ limit: n }),
              )
            }
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: space[2], paddingVertical: space[3] },
  head: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  icon: { width: 36, height: 36, borderRadius: radius.md },
});
