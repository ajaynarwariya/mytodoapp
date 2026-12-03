import { Check, ChevronDown } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { T } from './ui';
import { radius, space } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';

export interface DropdownOption<V extends string> {
  value: V;
  label: string;
  hint?: string;
}

/** A compact field that shows the current choice; tapping it opens a list to pick from. */
export function Dropdown<V extends string>({
  label,
  value,
  options,
  onChange,
  icon,
}: {
  label: string;
  value: V;
  options: DropdownOption<V>[];
  onChange: (v: V) => void;
  icon?: ReactNode;
}) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value) ?? options[0];

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${current?.label}. Tap to change`}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.field, { borderColor: c.line, backgroundColor: pressed ? c.brandTint : c.card }]}
      >
        {icon}
        <View style={{ flex: 1, minWidth: 0 }}>
          <T v="caption" color={c.muted} numberOfLines={1}>
            {label}
          </T>
          <T v="label" numberOfLines={1}>
            {current?.label}
          </T>
        </View>
        <ChevronDown color={c.muted} size={18} strokeWidth={1.75} />
      </Pressable>
      {open ? (
        <Modal transparent animationType="fade" visible onRequestClose={() => setOpen(false)} statusBarTranslucent>
          <Pressable accessibilityLabel="Close" style={styles.backdrop} onPress={() => setOpen(false)} />
          <View style={styles.center} pointerEvents="box-none">
            <View style={[styles.sheet, { backgroundColor: c.card, borderColor: c.line }]} accessibilityViewIsModal>
              <T v="title" accessibilityRole="header" style={{ paddingHorizontal: space[2] }}>
                {label}
              </T>
              <ScrollView style={{ maxHeight: 420 }}>
                {options.map((o) => {
                  const on = o.value === value;
                  return (
                    <Pressable
                      key={o.value}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: on }}
                      onPress={() => {
                        setOpen(false);
                        onChange(o.value);
                      }}
                      style={({ pressed }) => [styles.option, { backgroundColor: on || pressed ? c.brandTint : 'transparent' }]}
                    >
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <T v="task" color={on ? c.brand : c.ink} numberOfLines={1}>
                          {o.label}
                        </T>
                        {o.hint ? (
                          <T v="caption" color={c.muted} numberOfLines={1}>
                            {o.hint}
                          </T>
                        ) : null}
                      </View>
                      {on ? <Check color={c.brand} size={20} strokeWidth={2} /> : null}
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          </View>
        </Modal>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  field: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: space[2], borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space[3], paddingVertical: space[2], minHeight: 56 },
  backdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(8,8,24,0.55)' },
  center: { flex: 1, justifyContent: 'center', padding: space[4] },
  sheet: { borderRadius: radius.lg, borderWidth: 1, padding: space[3], gap: space[2], maxWidth: 420, width: '100%', alignSelf: 'center' },
  option: { flexDirection: 'row', alignItems: 'center', gap: space[3], borderRadius: radius.md, paddingHorizontal: space[3], paddingVertical: space[3], minHeight: 48 },
});
