import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { STORE_KEYS, validateBackup, type BackupFile } from './backupFormat';
import { dayKey } from './schedule';
import { useAysa } from '../store/useAysa';
import { useHealth } from '../store/useHealth';
import { useLife } from '../store/useLife';
import { useMoney } from '../store/useMoney';
import { usePlan } from '../store/usePlan';

export async function exportBackup(): Promise<void> {
  const pairs = await AsyncStorage.multiGet([...STORE_KEYS]);
  const data: Record<string, string> = {};
  for (const [k, v] of pairs) if (v) data[k] = v;
  const backup: BackupFile = { app: 'aysa', format: 1, exportedAt: new Date().toISOString(), data };
  const file = new File(Paths.cache, `aysa-backup-${dayKey(new Date())}.json`);
  file.create({ overwrite: true });
  file.write(JSON.stringify(backup));
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Save your Aysa backup' });
}

/** Lets the user pick a backup file. Returns the parsed backup, or an error. */
export async function pickBackup(): Promise<{ backup?: BackupFile; error?: string; cancelled?: boolean }> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', '*/*'], copyToCacheDirectory: true });
  if (res.canceled || !res.assets?.length) return { cancelled: true };
  try {
    const text = await new File(res.assets[0].uri).text();
    const parsed = JSON.parse(text);
    const err = validateBackup(parsed);
    return err ? { error: err } : { backup: parsed as BackupFile };
  } catch {
    return { error: 'Could not read that file. Pick the .json file Aysa saved.' };
  }
}

/** Replaces all data on this phone with the backup and reloads it. */
export async function restoreBackup(b: BackupFile): Promise<void> {
  await AsyncStorage.multiSet(Object.entries(b.data));
  await Promise.all([
    useAysa.persist.rehydrate(),
    useMoney.persist.rehydrate(),
    useHealth.persist.rehydrate(),
    usePlan.persist.rehydrate(),
    useLife.persist.rehydrate(),
  ]);
}
