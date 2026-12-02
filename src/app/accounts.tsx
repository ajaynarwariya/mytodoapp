import { router } from 'expo-router';
import { ChevronLeft, Landmark, CreditCard, Share2, X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, Share, StyleSheet, TextInput, View } from 'react-native';

import { Button, Card, Screen, SectionTitle, T, Toggle } from '../components/ui';
import { deriveAccounts, totalBalance, type Account } from '../lib/money/accounts';
import { formatINR } from '../lib/money/money';
import { refreshTransfers } from '../lib/money/sync';
import { useMoney } from '../store/useMoney';
import { radius, space, type } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';

export default function Accounts() {
  const { c } = useTheme();
  const txs = useMoney((s) => s.txs);
  const names = useMoney((s) => s.accountNames);
  const hidden = useMoney((s) => s.hiddenAccounts);
  const unread = useMoney((s) => s.unread);
  const myName = useMoney((s) => s.myName);
  const myVpas = useMoney((s) => s.myVpas);
  const { renameAccount, toggleHiddenAccount, setMyName, setMyVpas, dismissUnread } = useMoney.getState();
  const accounts = useMemo(() => deriveAccounts(txs), [txs]);
  const total = totalBalance(accounts, hidden);
  const [nameText, setNameText] = useState(myName);
  const [vpaText, setVpaText] = useState(myVpas.join(', '));

  const saveMe = () => {
    setMyName(nameText.trim());
    setMyVpas(
      vpaText
        .split(/[,\s]+/)
        .map((v) => v.trim().toLowerCase())
        .filter((v) => v.includes('@')),
    );
    refreshTransfers();
  };

  return (
    <Screen>
      <View style={styles.top}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={8} onPress={() => router.back()} style={styles.back}>
          <ChevronLeft color={c.ink} size={26} strokeWidth={1.75} />
        </Pressable>
        <T v="display" accessibilityRole="header" style={{ flex: 1 }}>
          My accounts
        </T>
      </View>

      <Card style={{ gap: space[1] }}>
        <T v="caption" color={c.muted}>
          BANK BALANCE
        </T>
        <T v="display">{total == null ? '–' : formatINR(total)}</T>
        <T v="caption" color={c.muted}>
          {total == null
            ? 'Shows up once a bank SMS with “Avl Bal” arrives.'
            : 'Total of the latest balance from each account’s bank SMS. Cards are not counted.'}
        </T>
      </Card>

      <SectionTitle>Accounts found in your SMS</SectionTitle>
      {accounts.length === 0 ? (
        <Card>
          <T v="body" color={c.muted}>
            No bank accounts yet. They appear here once Aysa reads your bank SMS.
          </T>
        </Card>
      ) : (
        accounts.map((a) => <AccountCard key={a.key} a={a} name={names[a.key] ?? ''} hidden={hidden.includes(a.key)} onRename={(n) => renameAccount(a.key, n)} onToggle={() => toggleHiddenAccount(a.key)} />)
      )}

      <SectionTitle>Spot transfers to yourself</SectionTitle>
      <Card style={{ gap: space[3] }}>
        <T v="body" color={c.muted}>
          Money moved between your own accounts is not spending or income. Aysa finds it when the same amount leaves one of your
          accounts and arrives in another within 30 minutes. Add your name and UPI IDs to catch the rest.
        </T>
        <View style={{ gap: space[1] }}>
          <T v="label" color={c.muted} nativeID="myNameLabel">
            YOUR NAME (AS ON YOUR BANK ACCOUNT)
          </T>
          <TextInput
            accessibilityLabelledBy="myNameLabel"
            value={nameText}
            onChangeText={setNameText}
            onEndEditing={saveMe}
            placeholder="e.g. Ajay Narwariya"
            placeholderTextColor={c.muted}
            autoCapitalize="words"
            style={[type.task, styles.input, { color: c.ink, borderColor: c.line }]}
          />
        </View>
        <View style={{ gap: space[1] }}>
          <T v="label" color={c.muted} nativeID="vpaLabel">
            YOUR UPI IDS
          </T>
          <TextInput
            accessibilityLabelledBy="vpaLabel"
            value={vpaText}
            onChangeText={setVpaText}
            onEndEditing={saveMe}
            placeholder="e.g. name@okhdfc, 98xxxxxx@ybl"
            placeholderTextColor={c.muted}
            autoCapitalize="none"
            autoCorrect={false}
            style={[type.task, styles.input, { color: c.ink, borderColor: c.line }]}
          />
        </View>
        <View style={{ alignSelf: 'flex-start' }}>
          <Button kind="outline" label="Save and check again" onPress={saveMe} />
        </View>
        <T v="caption" color={c.muted}>
          You can also open any payment and switch on “Own transfer”. Aysa remembers that person or account next time.
        </T>
      </Card>

      <SectionTitle
        right={
          unread.length ? (
            <Button kind="text" label="Share all" onPress={() => Share.share({ message: unread.map((u) => `[${u.address}] ${u.body}`).join('\n\n') }).catch(() => {})} />
          ) : undefined
        }
      >
        Bank SMS Aysa couldn’t read
      </SectionTitle>
      <Card style={{ paddingVertical: unread.length ? 0 : space[4] }}>
        {unread.length === 0 ? (
          <T v="body" color={c.muted}>
            None. Every bank SMS about money was read.
          </T>
        ) : (
          unread.slice(0, 50).map((u, i) => (
            <View key={u.id} style={[styles.sms, i < Math.min(unread.length, 50) - 1 && { borderBottomWidth: 1, borderBottomColor: c.line }]}>
              <View style={styles.inline}>
                <T v="label" color={c.muted} style={{ flex: 1 }}>
                  {u.address} · {new Date(u.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
                </T>
                <Pressable accessibilityRole="button" accessibilityLabel="Share this SMS" hitSlop={10} onPress={() => Share.share({ message: `[${u.address}] ${u.body}` }).catch(() => {})}>
                  <Share2 color={c.brand} size={18} strokeWidth={1.75} />
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel="Remove from list" hitSlop={10} onPress={() => dismissUnread(u.id)}>
                  <X color={c.muted} size={18} strokeWidth={1.75} />
                </Pressable>
              </View>
              <T v="body" selectable>
                {u.body}
              </T>
            </View>
          ))
        )}
      </Card>
      {unread.length ? (
        <T v="caption" color={c.muted}>
          Share these so Aysa can learn your bank’s format. You can hide your account number first.
        </T>
      ) : null}
    </Screen>
  );
}

function AccountCard({ a, name, hidden, onRename, onToggle }: { a: Account; name: string; hidden: boolean; onRename: (n: string) => void; onToggle: () => void }) {
  const { c } = useTheme();
  const [text, setText] = useState(name);
  const Icon = a.isCard ? CreditCard : Landmark;
  return (
    <Card style={{ gap: space[3] }}>
      <View style={styles.inline}>
        <View style={[styles.icon, { backgroundColor: c.brandTint }]}>
          <Icon color={c.brand} size={20} strokeWidth={1.75} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T v="task" numberOfLines={1}>
            {a.bank}
            {a.isCard ? ' card' : ''} {a.digits ? `••${a.digits}` : ''}
          </T>
          <T v="caption" color={c.muted}>
            {a.count} {a.count === 1 ? 'payment' : 'payments'}
            {a.balanceAt ? ` · balance on ${new Date(a.balanceAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}` : ''}
          </T>
        </View>
        {a.balance != null && !a.isCard ? <T v="title">{formatINR(a.balance)}</T> : null}
      </View>
      <TextInput
        accessibilityLabel={`Name for ${a.bank} ${a.digits ?? ''}`}
        value={text}
        onChangeText={setText}
        onEndEditing={() => onRename(text)}
        onBlur={() => onRename(text)}
        placeholder="Name it, e.g. Salary, Savings"
        placeholderTextColor={c.muted}
        style={[type.task, styles.input, { color: c.ink, borderColor: c.line }]}
      />
      {!a.isCard ? (
        <View style={styles.inline}>
          <T v="body" style={{ flex: 1 }}>
            Count in bank balance
          </T>
          <Toggle label="Count in bank balance" value={!hidden} onChange={onToggle} />
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  back: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  inline: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  icon: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  input: { borderWidth: 1, borderRadius: radius.md, padding: space[3] },
  sms: { gap: space[2], paddingVertical: space[3] },
});
