import { SymbolView } from 'expo-symbols';
import type { ComponentProps } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native';
import type { Transaction } from './contract';
import { formatShortDate, money, transactionTitle, transactionWallet, typeNames } from './format';
import { useSession } from './session';

const light = {
  dark: false,
  bg: '#f6f4ef',
  surface: '#fdfcfa',
  text: '#181614',
  muted: '#605a53',
  line: '#e6e2d9',
  accent: '#0a3d2b',
  onAccent: '#ffffff',
  subtle: '#e5eee6',
  income: '#117548',
  expense: '#b42343',
  error: '#a32137',
  errorBg: '#fbecef',
};
const dark = {
  dark: true,
  bg: '#121110',
  surface: '#1a1917',
  text: '#f7f5f0',
  muted: '#b6afa5',
  line: '#37332d',
  accent: '#72dab0',
  onAccent: '#09271b',
  subtle: '#26372f',
  income: '#6bdfac',
  expense: '#f595a5',
  error: '#ffa6b0',
  errorBg: '#3c2429',
};
const accents = {
  emerald: [light.accent, dark.accent],
  blue: ['#204a87', '#a2c8ff'],
  violet: ['#54338a', '#cdb3ff'],
  amber: ['#704919', '#f3c483'],
  rose: ['#892f4d', '#f7adc4'],
};

export function useColors() {
  const system = useColorScheme();
  const { overview } = useSession();
  const preferences = overview?.preferences;
  const isDark =
    preferences?.theme === 'dark' ||
    ((!preferences || preferences.theme === 'system') && system === 'dark');
  const palette = isDark ? dark : light;
  return { ...palette, accent: accents[preferences?.accentColor ?? 'emerald'][isDark ? 1 : 0] };
}

const materialSymbols = {
  'arrow.down.left': 'call_received',
  'arrow.left.arrow.right': 'swap_horiz',
  'arrow.up.right': 'call_made',
  banknote: 'payments',
  'building.columns': 'account_balance',
  calendar: 'calendar_today',
  checkmark: 'check',
  'chevron.down': 'keyboard_arrow_down',
  'chevron.right': 'chevron_right',
  creditcard: 'credit_card',
  eye: 'visibility',
  'eye.slash': 'visibility_off',
  house: 'home',
  'house.fill': 'home',
  'list.bullet': 'format_list_bulleted',
  'note.text': 'description',
  pencil: 'edit',
  'person.crop.circle': 'account_circle',
  plus: 'add',
  tag: 'sell',
  'wallet.bifold': 'account_balance_wallet',
  xmark: 'close',
} as const;

export type SymbolName = keyof typeof materialSymbols;

export function Icon({
  name,
  color,
  size = 20,
}: {
  name: SymbolName;
  color: ComponentProps<typeof SymbolView>['tintColor'];
  size?: number;
}) {
  return (
    <SymbolView
      accessible={false}
      name={{ ios: name, android: materialSymbols[name] }}
      tintColor={color}
      size={size}
      resizeMode="scaleAspectFit"
    />
  );
}

export function Button({
  label,
  onPress,
  icon,
  disabled = false,
  busy = false,
}: {
  label: string;
  onPress: () => void;
  icon?: SymbolName;
  disabled?: boolean;
  busy?: boolean;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || busy, busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: colors.accent },
        (pressed || disabled) && styles.dim,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={colors.onAccent} />
      ) : (
        icon && <Icon name={icon} color={colors.onAccent} />
      )}
      <Text style={[styles.buttonText, { color: colors.onAccent }]}>{label}</Text>
    </Pressable>
  );
}

export function Message({
  text,
  action,
  onAction,
}: {
  text: string;
  action?: string;
  onAction?: () => void;
}) {
  const colors = useColors();
  return (
    <View style={[styles.message, { backgroundColor: colors.errorBg }]}>
      <Text accessibilityRole="alert" style={{ color: colors.error, fontSize: 15 }}>
        {text}
      </Text>
      {action && onAction && (
        <Pressable onPress={onAction} accessibilityRole="button" style={styles.messageAction}>
          <Text style={{ color: colors.error, fontSize: 15, fontWeight: '700' }}>{action}</Text>
        </Pressable>
      )}
    </View>
  );
}

export function CenterState({
  text,
  loading = false,
  retry,
}: {
  text: string;
  loading?: boolean;
  retry?: () => void;
}) {
  const colors = useColors();
  return (
    <View style={[styles.center, { backgroundColor: colors.bg }]}>
      {loading && <ActivityIndicator color={colors.accent} />}
      <Text style={{ color: colors.muted, fontSize: 16, textAlign: 'center' }}>{text}</Text>
      {retry && <Button label="Thử lại" onPress={retry} />}
    </View>
  );
}

export function SectionTitle({ children }: { children: string }) {
  const colors = useColors();
  return (
    <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.text }]}>
      {children}
    </Text>
  );
}

export function IconButton({
  label,
  icon,
  onPress,
  color,
}: {
  label: string;
  icon: SymbolName;
  onPress: () => void;
  color?: string;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={styles.iconButton}
    >
      <Icon name={icon} color={color ?? colors.accent} size={24} />
    </Pressable>
  );
}

const transactionIcons: Record<Transaction['type'], SymbolName> = {
  expense: 'arrow.up.right',
  income: 'arrow.down.left',
  transfer: 'arrow.left.arrow.right',
};

export function TransactionRow({ item, onPress }: { item: Transaction; onPress: () => void }) {
  const colors = useColors();
  const sign = item.type === 'income' ? '+' : item.type === 'expense' ? '−' : '';
  const amount = `${sign}${money(item.amount)}`;
  const amountColor = item.type === 'income' ? colors.income : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      accessibilityLabel={`${transactionTitle(item)}, ${typeNames[item.type]}, ${amount}, ${transactionWallet(item)}, ${formatShortDate(item.occurredAt)}`}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: pressed ? colors.subtle : colors.surface },
      ]}
    >
      <View
        style={[
          styles.symbolCircle,
          { backgroundColor: item.type === 'expense' ? colors.errorBg : colors.subtle },
        ]}
      >
        <Icon
          name={transactionIcons[item.type]}
          color={item.type === 'expense' ? colors.expense : colors.accent}
          size={16}
        />
      </View>
      <View style={styles.textColumn}>
        <Text style={[styles.rowTitle, { color: colors.text }]}>{transactionTitle(item)}</Text>
        <Text style={[styles.rowSubtitle, { color: colors.muted }]}>
          {formatShortDate(item.occurredAt)} · {transactionWallet(item)}
        </Text>
      </View>
      <Text style={[styles.rowAmount, { color: amountColor }]}>{amount}</Text>
    </Pressable>
  );
}

export const styles = StyleSheet.create({
  screen: { flex: 1 },
  page: { padding: 16, paddingBottom: 28, gap: 14 },
  section: { borderRadius: 16, overflow: 'hidden' },
  sectionTitle: {
    fontSize: 19,
    fontWeight: '700',
    paddingTop: 13,
    paddingHorizontal: 14,
    paddingBottom: 3,
  },
  small: { fontSize: 14, lineHeight: 20 },
  emptyText: { fontSize: 15, padding: 14, lineHeight: 21 },
  title: { fontSize: 33, fontWeight: '700', letterSpacing: -0.7 },
  button: {
    minHeight: 49,
    borderRadius: 12,
    paddingHorizontal: 15,
    paddingVertical: 11,
    gap: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { flexShrink: 1, fontSize: 17, fontWeight: '700', textAlign: 'center' },
  dim: { opacity: 0.56 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 14, padding: 28 },
  message: { paddingHorizontal: 13, paddingTop: 11, paddingBottom: 11, borderRadius: 12 },
  messageAction: { minHeight: 44, justifyContent: 'center' },
  iconButton: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  row: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 13,
    paddingVertical: 9,
    gap: 10,
  },
  rowTitle: { fontSize: 16, fontWeight: '600' },
  rowSubtitle: { fontSize: 13, marginTop: 2 },
  rowAmount: {
    fontSize: 16,
    fontWeight: '600',
    maxWidth: '46%',
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  textColumn: { flex: 1, minWidth: 0 },
  symbolCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
