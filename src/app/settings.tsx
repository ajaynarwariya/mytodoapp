import { router, useFocusEffect } from 'expo-router';
import { ChevronLeft, ChevronRight, Trash2 } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Linking, Platform, Pressable, TextInput, View } from 'react-native';

import { GlassSizeChips, IntervalChips, RoutineFields } from '../components/RoutineFields';
import { Button, Card, Chips, Row, Screen, SectionTitle, Stepper, T, Toggle } from '../components/ui';
import { canUseAppLock, confirmIdentity } from '../components/AppLock';
import { AysaAlarm, alarmAvailable } from '../../modules/aysa-usage/alarm';
import { AysaSms, smsAvailable } from '../../modules/aysa-usage/sms';
import { askPermission, getPermission, sendTestReminder } from '../lib/notifications';
import { useMoney } from '../store/useMoney';
import { useLife } from '../store/useLife';
import { useBlock } from '../store/useBlock';
import { clockToMinutes, formatClock, minutesToClock } from '../lib/schedule';
import { useAysa, type ThemeChoice } from '../store/useAysa';
import { radius, space, type } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';
import { canPick, pickClock } from '../lib/pickers';

export default function SettingsScreen() {
  const { c } = useTheme();
  const s = useAysa((st) => st.settings);
  const update = useAysa((st) => st.updateSettings);
  const [perm, setPerm] = useState<'granted' | 'denied' | 'undetermined'>('undetermined');
  const smsAutoAdd = useMoney((st) => st.smsAutoAdd);
  const setSmsAutoAdd = useMoney((st) => st.setSmsAutoAdd);
  const [lockMsg, setLockMsg] = useState('');
  const [fullScreenOk, setFullScreenOk] = useState(() => AysaAlarm.canFullScreen());
  const [testNote, setTestNote] = useState('');
  const life = useLife();
  const [quietLabel, setQuietLabel] = useState('');
  const contactName = useBlock((st) => st.contactName);
  const contactPhone = useBlock((st) => st.contactPhone);
  const setContact = useBlock((st) => st.setContact);

  const toggleSms = async (on: boolean) => {
    setSmsAutoAdd(on);
    if (on && !AysaSms.hasPermission()) await AysaSms.requestPermission();
  };

  const toggleLock = async (on: boolean) => {
    setLockMsg('');
    if (on && !(await canUseAppLock())) {
      setLockMsg('Set a screen lock (PIN, pattern or fingerprint) on your phone first.');
      return;
    }
    // Turning it off needs your fingerprint or PIN too.
    if (!(await confirmIdentity(on ? 'Turn on app lock' : 'Turn off app lock'))) return;
    update({ appLock: on });
  };

  useFocusEffect(
    useCallback(() => {
      getPermission().then(setPerm);
      setFullScreenOk(AysaAlarm.canFullScreen());
    }, []),
  );

  const enableNotifications = async () => {
    const ok = await askPermission();
    if (!ok && Platform.OS !== 'web') Linking.openSettings();
    setPerm(await getPermission());
  };

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={8} onPress={() => router.back()} style={{ width: 44, height: 44, justifyContent: 'center' }}>
          <ChevronLeft color={c.ink} size={26} strokeWidth={1.75} />
        </Pressable>
        <T v="display" accessibilityRole="header" style={{ flex: 1 }}>
          Settings
        </T>
      </View>

      <SectionTitle>You</SectionTitle>
      <Card>
        <T v="label" color={c.muted} nativeID="nameLabel">
          YOUR NAME
        </T>
        <TextInput
          accessibilityLabelledBy="nameLabel"
          value={s.name}
          onChangeText={(name) => update({ name: name.slice(0, 30) })}
          placeholder="What should Aysa call you?"
          placeholderTextColor={c.muted}
          style={[type.task, { color: c.ink, borderColor: c.line, borderWidth: 1, borderRadius: radius.md, padding: space[3], marginTop: space[2] }]}
        />
      </Card>

      <SectionTitle>Daily routine</SectionTitle>
      <RoutineFields />

      {alarmAvailable ? (
        <>
          <SectionTitle>Ring like an alarm</SectionTitle>
          <Card style={{ gap: space[3] }}>
            <T v="body" color={c.muted}>
              Instead of a quiet notification, the reminder rings and fills the screen like an incoming call, even when the phone is locked,
              until you tap a button.
            </T>
            <Row
              title="Water"
              hint="Open Aysa from the alarm to log your glass"
              right={<Toggle label="Water reminders ring like an alarm" value={s.waterAlarm} onChange={(waterAlarm) => update({ waterAlarm })} />}
            />
            <Row
              title="Medicine"
              hint="Open Aysa from the alarm to mark the dose"
              right={<Toggle label="Medicine reminders ring like an alarm" value={s.medAlarm} onChange={(medAlarm) => update({ medAlarm })} />}
              last
            />
            {(s.waterAlarm || s.medAlarm) && !fullScreenOk ? (
              <Card style={{ gap: space[2], borderColor: c.sun }}>
                <T v="task">One more step</T>
                <T v="body" color={c.muted}>
                  Android needs your OK to show full-screen alerts. Without it the alarm still rings, but only as a banner at the top.
                </T>
                <Button
                  kind="outline"
                  label="Allow full-screen alerts"
                  onPress={() => {
                    AysaAlarm.openFullScreenSettings();
                    setTimeout(() => setFullScreenOk(AysaAlarm.canFullScreen()), 1500);
                  }}
                />
              </Card>
            ) : null}
            {s.waterAlarm || s.medAlarm ? (
              <View style={{ alignSelf: 'flex-start' }}>
                <Button
                  kind="text"
                  label={testNote || 'Try it: ring in 10 seconds'}
                  onPress={() => {
                    AysaAlarm.schedule(`test:${Date.now()}`, new Date(Date.now() + 10_000), s.medAlarm && !s.waterAlarm ? 'med' : 'water', 'This is your Aysa alarm', 'Tap a button to stop it.');
                    setTestNote('Ringing in 10 seconds… lock the phone to see it');
                    setTimeout(() => setTestNote(''), 12_000);
                  }}
                />
              </View>
            ) : null}
          </Card>
        </>
      ) : null}

      {alarmAvailable ? (
        <>
          <SectionTitle>Keep reminding until done</SectionTitle>
          <Card style={{ gap: space[3] }}>
            <Row
              title="Repeat every 30 seconds"
              hint="Water, medicine and task notifications come back until you log the glass, mark the dose taken or tick the task, in Aysa. Or snooze them for 15 min, 30 min or 1 hour from the notification. They stop by themselves after 30 minutes."
              right={<Toggle label="Repeat reminders every 30 seconds until done" value={s.repeatReminders} onChange={(repeatReminders) => update({ repeatReminders })} />}
              last
            />
          </Card>
        </>
      ) : null}

      <SectionTitle>Water reminders</SectionTitle>
      <Card style={{ gap: space[4] }}>
        <Row
          title="Remind me to drink"
          hint="Only if I haven't logged a glass for a while"
          right={<Toggle label="Water reminders" value={s.waterReminders} onChange={(waterReminders) => update({ waterReminders })} />}
          last
        />
        <View style={{ gap: space[2], opacity: s.waterReminders ? 1 : 0.5 }}>
          <T v="label" color={c.muted}>
            GAP BETWEEN GLASSES
          </T>
          <IntervalChips />
        </View>
        <View style={{ gap: space[2] }}>
          <T v="label" color={c.muted}>
            MY GLASS SIZE
          </T>
          <GlassSizeChips />
        </View>
        {perm !== 'granted' ? (
          <View style={{ gap: space[2] }}>
            <T v="body" color={c.danger}>
              Notifications are off, so Aysa can’t remind you.
            </T>
            <Button label="Turn on notifications" onPress={enableNotifications} />
          </View>
        ) : (
          <Button kind="outline" label="Send a test reminder in 5 seconds" onPress={() => sendTestReminder()} />
        )}
      </Card>

      <SectionTitle>Sleep and eyes</SectionTitle>
      <Card style={{ gap: space[4] }}>
        <Row
          title="Bedtime reminder"
          hint="30 minutes before your bedtime"
          right={<Toggle label="Bedtime reminder" value={s.bedtimeReminder} onChange={(bedtimeReminder) => update({ bedtimeReminder })} />}
        />
        <Row
          title="Eye rest"
          hint="A nudge after long phone use (needs usage access)"
          right={<Toggle label="Eye rest" value={s.eyeRest} onChange={(eyeRest) => update({ eyeRest })} />}
          last
        />
        <View style={{ gap: space[2], opacity: s.eyeRest ? 1 : 0.5 }}>
          <T v="label" color={c.muted}>
            REMIND ME AFTER CONTINUOUS USE OF
          </T>
          <Chips
            options={[20, 30, 45, 60].map((m) => ({ label: `${m} min`, value: m }))}
            value={s.eyeRestMin}
            onChange={(eyeRestMin) => update({ eyeRestMin })}
          />
          <T v="caption" color={c.muted}>
            Android checks about every 15 minutes, so the nudge can come a little later.
          </T>
        </View>
      </Card>

      <SectionTitle>Assistant</SectionTitle>
      <Card>
        <Row
          title="Morning plan"
          hint="15 minutes after you wake up"
          right={<Toggle label="Morning plan" value={life.morningPlan} onChange={(v) => life.setReports(v, life.nightReport)} />}
        />
        <Row
          title="Night report"
          hint="45 minutes before bedtime, with a tip for tomorrow"
          right={<Toggle label="Night report" value={life.nightReport} onChange={(v) => life.setReports(life.morningPlan, v)} />}
        />
        <Row
          title="Weekly summary"
          hint="Sunday at 7 PM: water, steps, sleep, phone time, money and tasks for the week"
          right={<Toggle label="Weekly summary" value={life.weeklyReport} onChange={life.setWeeklyReport} />}
        />
        <Row
          title="Night mode"
          hint="Dim, warm colours after bedtime"
          right={<Toggle label="Night mode" value={life.nightMode} onChange={life.setNightMode} />}
          last
        />
      </Card>

      <SectionTitle>Quiet hours</SectionTitle>
      <Card style={{ gap: space[3] }}>
        <T v="body" color={c.muted}>
          No water, eye-rest or stand-up nudges during these times, e.g. meetings or prayer. Sleep time is always quiet.
        </T>
        {life.quietHours.map((q, i) => {
          const set = (patch: Partial<typeof q>) => life.setQuietHours(life.quietHours.map((x, j) => (j === i ? { ...x, ...patch } : x)));
          return (
            <View key={i} style={{ gap: space[2], borderTopWidth: i ? 1 : 0, borderTopColor: c.line, paddingTop: i ? space[3] : 0 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
                <T v="task" style={{ flex: 1 }}>
                  {q.label}
                </T>
                <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${q.label}`} hitSlop={10} onPress={() => life.setQuietHours(life.quietHours.filter((_, j) => j !== i))}>
                  <Trash2 color={c.muted} size={18} strokeWidth={1.75} />
                </Pressable>
              </View>
              <Row
                title="From"
                right={
                  <Stepper
                    label={`${q.label} start`}
                    value={formatClock(q.from)}
                    onMinus={() => set({ from: minutesToClock(clockToMinutes(q.from) - 15) })}
                    onPlus={() => set({ from: minutesToClock(clockToMinutes(q.from) + 15) })}
                    onPressValue={canPick ? () => pickClock(q.from, `${q.label} from`).then((t) => t && set({ from: t })) : undefined}
                  />
                }
              />
              <Row
                title="To"
                right={
                  <Stepper
                    label={`${q.label} end`}
                    value={formatClock(q.to)}
                    onMinus={() => set({ to: minutesToClock(clockToMinutes(q.to) - 15) })}
                    onPlus={() => set({ to: minutesToClock(clockToMinutes(q.to) + 15) })}
                    onPressValue={canPick ? () => pickClock(q.to, `${q.label} to`).then((t) => t && set({ to: t })) : undefined}
                  />
                }
                last
              />
            </View>
          );
        })}
        <View style={{ flexDirection: 'row', gap: space[2] }}>
          <TextInput
            accessibilityLabel="Quiet hours name"
            value={quietLabel}
            onChangeText={setQuietLabel}
            placeholder="e.g. Office meeting"
            placeholderTextColor={c.muted}
            style={[type.task, { flex: 1, minWidth: 0, color: c.ink, borderColor: c.line, borderWidth: 1, borderRadius: radius.md, padding: space[3] }]}
          />
          <Button
            label="Add"
            disabled={!quietLabel.trim()}
            onPress={() => {
              life.setQuietHours([...life.quietHours, { label: quietLabel.trim(), from: '13:00', to: '14:00' }]);
              setQuietLabel('');
            }}
          />
        </View>
      </Card>

      <SectionTitle>Emergency contact</SectionTitle>
      <Card style={{ gap: space[2] }}>
        <T v="body" color={c.muted}>
          One tap to call them from Today and from the block screen. Calls are never blocked.
        </T>
        <TextInput
          accessibilityLabel="Emergency contact name"
          value={contactName}
          onChangeText={(v) => setContact(v.slice(0, 40), contactPhone)}
          placeholder="Name, e.g. Mummy"
          placeholderTextColor={c.muted}
          style={[type.task, { color: c.ink, borderColor: c.line, borderWidth: 1, borderRadius: radius.md, padding: space[3] }]}
        />
        <TextInput
          accessibilityLabel="Emergency contact phone"
          value={contactPhone}
          onChangeText={(v) => setContact(contactName, v.replace(/[^\d+ ]/g, '').slice(0, 20))}
          keyboardType="phone-pad"
          placeholder="Phone number"
          placeholderTextColor={c.muted}
          style={[type.task, { color: c.ink, borderColor: c.line, borderWidth: 1, borderRadius: radius.md, padding: space[3] }]}
        />
      </Card>

      <SectionTitle>Money and privacy</SectionTitle>
      <Card style={{ gap: space[2] }}>
        {smsAvailable ? (
          <Row
            title="Add expenses from bank SMS"
            hint="Reads bank and UPI messages on this phone only"
            right={<Toggle label="Add expenses from bank SMS" value={smsAutoAdd} onChange={toggleSms} />}
          />
        ) : null}
        <Row
          title="App lock"
          hint="Fingerprint or phone PIN to open Aysa"
          right={<Toggle label="App lock" value={s.appLock} onChange={toggleLock} />}
          last
        />
        {lockMsg ? (
          <T v="body" color={c.danger}>
            {lockMsg}
          </T>
        ) : null}
      </Card>

      <Pressable accessibilityRole="button" onPress={() => router.push('/setup')}>
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}>
          <View style={{ flex: 1 }}>
            <T v="task">Is everything working?</T>
            <T v="caption" color={c.muted}>
              Permissions and battery settings that keep Aysa working
            </T>
          </View>
          <ChevronRight color={c.muted} size={20} strokeWidth={1.75} />
        </Card>
      </Pressable>

      <Pressable accessibilityRole="button" onPress={() => router.push('/backup')}>
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}>
          <View style={{ flex: 1 }}>
            <T v="task">Backup and restore</T>
            <T v="caption" color={c.muted}>
              Save all your data to a file, or bring it back on a new phone
            </T>
          </View>
          <ChevronRight color={c.muted} size={20} strokeWidth={1.75} />
        </Card>
      </Pressable>

      <SectionTitle>Appearance</SectionTitle>
      <Card style={{ gap: space[2] }}>
        <T v="label" color={c.muted}>
          THEME
        </T>
        <Chips<ThemeChoice>
          options={[
            { label: 'Same as phone', value: 'system' },
            { label: 'Light', value: 'light' },
            { label: 'Dark', value: 'dark' },
          ]}
          value={s.theme}
          onChange={(theme) => update({ theme })}
        />
      </Card>

      <T v="caption" color={c.muted} style={{ textAlign: 'center' }}>
        Aysa · version 1.0 · Your data stays on this phone
      </T>
    </Screen>
  );
}
