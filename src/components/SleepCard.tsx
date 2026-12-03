import { router } from "expo-router";
import { ChevronRight, Moon } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Button, Card, Stepper, T } from "./ui";
import { formatDuration } from "../lib/phone";
import { formatClock, formatTime } from "../lib/schedule";
import { nightWindow } from "../lib/sleep";
import { useAysa } from "../store/useAysa";
import { space } from "../theme/tokens";
import { useTheme } from "../theme/useTheme";
import { canPick, pickTimeOf } from "../lib/pickers";

const STEP = 15 * 60_000;

/** Last night's sleep: guessed from phone use, confirmed or corrected by the user. */
export function SleepCard({
  usageAccess,
  history = true,
}: {
  usageAccess: boolean;
  history?: boolean;
}) {
  const { c } = useTheme();
  const settings = useAysa((s) => s.settings);
  const sleep = useAysa((s) => s.sleep);
  const setSleep = useAysa((s) => s.setSleep);
  const [editing, setEditing] = useState(false);

  const now = new Date();
  const { morningKey, nightStart } = nightWindow(settings, now);
  const entry = sleep[morningKey];
  const [draft, setDraft] = useState<{ start: number; end: number } | null>(
    null,
  );

  const startEdit = () => {
    const fallbackStart = new Date(
      nightStart.getTime() + 3 * 60 * 60_000,
    ).getTime(); // usual bedtime
    const fallbackEnd = new Date(now);
    const [wh, wm] = settings.wakeTime.split(":").map(Number);
    fallbackEnd.setHours(wh, wm, 0, 0);
    setDraft(
      entry
        ? { start: entry.start, end: entry.end }
        : { start: fallbackStart, end: fallbackEnd.getTime() },
    );
    setEditing(true);
  };

  const save = () => {
    if (draft && draft.end > draft.start) {
      setSleep(morningKey, { ...draft, confirmed: true, source: "manual" });
    }
    setEditing(false);
  };

  const header = (
    <View style={styles.head}>
      <Moon color={c.brand} size={22} strokeWidth={1.75} />
      <T v="title" style={{ flex: 1 }}>
        Last night
      </T>
      {history ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Sleep history: weeks and months"
          hitSlop={8}
          onPress={() => router.push("/sleep")}
          style={({ pressed }) => [styles.more, { opacity: pressed ? 0.6 : 1 }]}
        >
          <T v="label" color={c.brand}>
            History
          </T>
          <ChevronRight color={c.brand} size={18} strokeWidth={2} />
        </Pressable>
      ) : null}
    </View>
  );

  if (editing && draft) {
    const shift = (k: "start" | "end", by: number) =>
      setDraft({ ...draft, [k]: draft[k] + by });
    return (
      <Card style={{ gap: space[3] }}>
        {header}
        <View style={styles.editRow}>
          <T v="task" style={{ flex: 1 }}>
            Fell asleep
          </T>
          <Stepper
            label="sleep time"
            value={formatTime(new Date(draft.start))}
            onMinus={() => shift("start", -STEP)}
            onPlus={() => shift("start", STEP)}
            onPressValue={
              canPick
                ? () =>
                    pickAround(
                      draft.start,
                      draft.end,
                      true,
                      "Fell asleep at",
                    ).then((t) => t != null && setDraft({ ...draft, start: t }))
                : undefined
            }
          />
        </View>
        <View style={styles.editRow}>
          <T v="task" style={{ flex: 1 }}>
            Woke up
          </T>
          <Stepper
            label="wake-up time"
            value={formatTime(new Date(draft.end))}
            onMinus={() => shift("end", -STEP)}
            onPlus={() => shift("end", STEP)}
            onPressValue={
              canPick
                ? () =>
                    pickAround(
                      draft.end,
                      draft.start,
                      false,
                      "Woke up at",
                    ).then((t) => t != null && setDraft({ ...draft, end: t }))
                : undefined
            }
          />
        </View>
        <T v="caption" color={c.muted}>
          {draft.end > draft.start
            ? `${formatDuration(draft.end - draft.start)} of sleep`
            : "Wake-up must be after falling asleep"}
        </T>
        <View style={styles.buttons}>
          <View style={{ flex: 1 }}>
            <Button
              kind="outline"
              label="Cancel"
              onPress={() => setEditing(false)}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Button
              label="Save"
              onPress={save}
              disabled={draft.end <= draft.start}
            />
          </View>
        </View>
      </Card>
    );
  }

  if (!entry) {
    return (
      <Card style={{ gap: space[2] }}>
        {header}
        <T v="body" color={c.muted}>
          {usageAccess
            ? `No sleep found yet. Aysa reads it from when you stopped and started using your phone. Usual bedtime: ${formatClock(settings.sleepTime)}.`
            : "Allow usage access on the Phone tab and Aysa will track your sleep automatically."}
        </T>
        <View style={{ alignSelf: "flex-start" }}>
          <Button kind="text" label="Add it myself" onPress={startEdit} />
        </View>
      </Card>
    );
  }

  const dur = entry.end - entry.start;
  return (
    <Card style={{ gap: space[2] }}>
      {header}
      <T v="stat">{formatDuration(dur)}</T>
      <T v="body" color={c.muted}>
        {formatTime(new Date(entry.start))} → {formatTime(new Date(entry.end))}
        {dur < 6 * 60 * 60_000
          ? " · A bit short. Try for 7–8 hours tonight."
          : ""}
      </T>
      {entry.confirmed ? null : (
        <>
          <T v="body">Is this right?</T>
          <View style={styles.buttons}>
            <View style={{ flex: 1 }}>
              <Button kind="outline" label="Fix it" onPress={startEdit} />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                label="Yes, correct"
                onPress={() =>
                  setSleep(morningKey, { ...entry, confirmed: true })
                }
              />
            </View>
          </View>
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: space[3] },
  editRow: { flexDirection: "row", alignItems: "center", gap: space[3] },
  buttons: { flexDirection: "row", gap: space[3] },
  more: { flexDirection: "row", alignItems: "center", gap: 2, minHeight: 40 },
});

/**
 * Pick a clock time for one end of the night. The chosen time is placed on the day that
 * makes sense: falling asleep within the 24 hours before waking, waking within 24 hours after.
 */
async function pickAround(
  current: number,
  other: number,
  isStart: boolean,
  title: string,
): Promise<number | null> {
  const d = await pickTimeOf(new Date(current), title);
  if (!d) return null;
  let t = d.getTime();
  const DAY = 24 * 60 * 60_000;
  if (isStart) {
    while (t >= other) t -= DAY;
    while (other - t > DAY) t += DAY;
  } else {
    while (t <= other) t += DAY;
    while (t - other > DAY) t -= DAY;
  }
  return t;
}
