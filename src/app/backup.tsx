import { router } from 'expo-router';
import { Download, Upload, X } from 'lucide-react-native';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { Button, Card, Screen, T } from '../components/ui';
import { exportBackup, pickBackup, restoreBackup } from '../lib/backup';
import type { BackupFile } from '../lib/backupFormat';
import { space } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';

export default function Backup() {
  const { c } = useTheme();
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [pending, setPending] = useState<BackupFile | null>(null);
  const native = Platform.OS !== 'web';

  const doExport = async () => {
    setMsg(null);
    try {
      await exportBackup();
      setMsg({ text: 'Backup file created. Save it to Google Drive, email it to yourself, or keep it in WhatsApp.', ok: true });
    } catch {
      setMsg({ text: 'Could not create the backup. Try again.', ok: false });
    }
  };

  const doPick = async () => {
    setMsg(null);
    const r = await pickBackup();
    if (r.cancelled) return;
    if (r.error) setMsg({ text: r.error, ok: false });
    else if (r.backup) setPending(r.backup);
  };

  const doRestore = async () => {
    if (!pending) return;
    await restoreBackup(pending);
    setPending(null);
    setMsg({ text: 'Restored. All your data from the backup is back.', ok: true });
  };

  return (
    <Screen>
      <View style={styles.top}>
        <T v="display" accessibilityRole="header" style={{ flex: 1 }}>
          Backup
        </T>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => router.back()} hitSlop={12} style={styles.close}>
          <X color={c.ink} size={24} strokeWidth={1.75} />
        </Pressable>
      </View>
      <T v="body" color={c.muted}>
        Aysa keeps everything only on this phone. If the phone is lost or changed, the data is gone, unless you have a backup. Make one every week or two.
      </T>

      <Card style={{ gap: space[3] }}>
        <View style={styles.inline}>
          <Download color={c.brand} size={22} strokeWidth={1.75} />
          <T v="title">Save a backup</T>
        </View>
        <T v="body" color={c.muted}>
          Creates one file with all your water, sleep, money, medicine, tasks, habits and settings.
        </T>
        <Button label="Create backup file" onPress={doExport} disabled={!native} />
      </Card>

      <Card style={{ gap: space[3] }}>
        <View style={styles.inline}>
          <Upload color={c.brand} size={22} strokeWidth={1.75} />
          <T v="title">Restore from a backup</T>
        </View>
        <T v="body" color={c.muted}>
          Pick an Aysa backup file. It replaces everything on this phone.
        </T>
        {pending ? (
          <View style={{ gap: space[2] }}>
            <T v="body">
              Backup from {new Date(pending.exportedAt).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })}. Replace all data on this phone with it?
            </T>
            <View style={{ flexDirection: 'row', gap: space[3] }}>
              <View style={{ flex: 1 }}>
                <Button kind="outline" label="Cancel" onPress={() => setPending(null)} />
              </View>
              <View style={{ flex: 1 }}>
                <Button label="Replace" onPress={doRestore} />
              </View>
            </View>
          </View>
        ) : (
          <Button kind="outline" label="Choose backup file" onPress={doPick} disabled={!native} />
        )}
      </Card>

      {msg ? (
        <T v="body" color={msg.ok ? c.brand : c.danger}>
          {msg.text}
        </T>
      ) : null}
      {!native ? (
        <T v="caption" color={c.muted}>
          Backup works in the installed app.
        </T>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center' },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  inline: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
});
