import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { create } from 'zustand';

import { Button, T } from './ui';
import { radius, space, type } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';

interface NumberRequest {
  title: string;
  value: number;
  min: number;
  max: number;
  /** Shown after the box, e.g. "steps" or "L". */
  unit?: string;
  /** Allow decimals like 2.5. */
  decimals?: boolean;
  resolve: (n: number | null) => void;
}

const useNumberRequest = create<{ req: NumberRequest | null; set: (r: NumberRequest | null) => void }>((set) => ({
  req: null,
  set: (req) => set({ req }),
}));

/** Opens a box to type a number. Resolves null if cancelled. */
export function askNumber(opts: Omit<NumberRequest, 'resolve'>): Promise<number | null> {
  return new Promise((resolve) => {
    useNumberRequest.getState().req?.resolve(null);
    useNumberRequest.getState().set({ ...opts, resolve });
  });
}

/** Mounted once in the root layout. */
export function NumberPromptHost() {
  const req = useNumberRequest((s) => s.req);
  if (!req) return null;
  return <NumberSheet key={`${req.title}${req.value}`} req={req} />;
}

const fmt = (n: number) => n.toLocaleString('en-IN', { maximumFractionDigits: 2 });

function NumberSheet({ req }: { req: NumberRequest }) {
  const { c } = useTheme();
  const [text, setText] = useState(String(req.value));
  const [error, setError] = useState('');
  const close = (n: number | null) => {
    useNumberRequest.getState().set(null);
    req.resolve(n);
  };
  const save = () => {
    const n = Number(text.replace(/,/g, '').replace(/[^\d.]/g, ''));
    if (!text.trim() || !isFinite(n)) return setError('Type a number.');
    if (n < req.min || n > req.max) return setError(`Pick between ${fmt(req.min)} and ${fmt(req.max)}${req.unit ? ` ${req.unit}` : ''}.`);
    close(req.decimals ? Math.round(n * 100) / 100 : Math.round(n));
  };

  return (
    <Modal transparent animationType="fade" visible onRequestClose={() => close(null)} statusBarTranslucent>
      <Pressable accessibilityLabel="Close" style={styles.backdrop} onPress={() => close(null)} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.center} pointerEvents="box-none">
        <View style={[styles.sheet, { backgroundColor: c.card, borderColor: c.line }]} accessibilityViewIsModal>
          <T v="title" accessibilityRole="header">
            {req.title}
          </T>
          <View style={styles.row}>
            <TextInput
              accessibilityLabel={req.title}
              value={text}
              autoFocus
              selectTextOnFocus
              onChangeText={(t) => {
                setError('');
                setText(t.replace(req.decimals ? /[^\d.,]/g : /[^\d,]/g, ''));
              }}
              onSubmitEditing={save}
              keyboardType={req.decimals ? 'decimal-pad' : 'number-pad'}
              style={[type.display, styles.field, { color: c.ink, borderColor: c.brand, backgroundColor: c.surface }]}
            />
            {req.unit ? (
              <T v="title" color={c.muted}>
                {req.unit}
              </T>
            ) : null}
          </View>
          <T v="caption" color={error ? c.danger : c.muted} accessibilityLiveRegion="polite">
            {error || `From ${fmt(req.min)} to ${fmt(req.max)}`}
          </T>
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Button kind="outline" label="Cancel" onPress={() => close(null)} />
            </View>
            <View style={{ flex: 1 }}>
              <Button label="Save" onPress={save} />
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(8,8,24,0.55)' },
  center: { flex: 1, justifyContent: 'center', padding: space[4] },
  sheet: { borderRadius: radius.lg, borderWidth: 1, padding: space[4], gap: space[3], maxWidth: 420, width: '100%', alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  field: { flex: 1, minWidth: 0, borderWidth: 2, borderRadius: radius.md, textAlign: 'center', paddingVertical: space[2] },
});
