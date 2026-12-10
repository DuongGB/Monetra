import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import NativeSegmentedControl, {
  type SegmentedControlProps,
} from '@react-native-segmented-control/segmented-control';
import { randomUUID } from 'expo-crypto';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentType } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  InputAccessoryView,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ApiError, createTransaction, editTransaction, loadTransaction } from '../../src/client';
import type {
  Overview,
  TransactionDetail,
  TransactionInput,
  TransactionType,
} from '../../src/contract';
import {
  formatFullDate,
  formatNumber,
  money,
  timezone,
  transactionTypes,
  typeNames,
} from '../../src/format';
import { useSession } from '../../src/session';
import { CenterState, Icon, Message, styles, useColors, type SymbolName } from '../../src/ui';

const maximumAmount = 999_999_999_999;
const numericAccessory = 'monetra-number-pad';
const isAndroid = Platform.OS === 'android';
const transactionDateRange = {
  minimumDate: new Date('1900-01-01T00:00:00Z'),
  maximumDate: new Date('2100-12-31T23:59:59Z'),
};
// The package's class declaration uses legacy React Native instance types.
const SegmentedControl = NativeSegmentedControl as unknown as ComponentType<SegmentedControlProps>;

interface Draft {
  type: TransactionType;
  amount: string;
  walletId: string;
  toWalletId: string;
  categoryId: string;
  occurredAt: Date;
  note: string;
}

type Picker = 'walletId' | 'toWalletId' | 'categoryId';

function makeDraft(overview: Overview, tx?: TransactionDetail): Draft {
  const active = overview.wallets.filter((wallet) => !wallet.archivedAt);
  const preferred =
    active.find((wallet) => wallet.id === overview.preferences.defaultWalletId) ??
    active.find((wallet) => wallet.id === overview.lastUsedWalletId) ??
    active[0];
  return {
    type: tx?.type ?? overview.preferences.defaultTransactionType,
    amount: tx ? String(tx.amount) : '',
    walletId: tx?.walletId ?? preferred?.id ?? '',
    toWalletId: tx?.toWalletId ?? '',
    categoryId: tx?.categoryId ?? '',
    occurredAt: tx ? new Date(tx.occurredAt) : new Date(),
    note: tx?.note ?? '',
  };
}

function Field({
  label,
  value,
  icon,
  onPress,
  disabled,
}: {
  label: string;
  value: string;
  icon: SymbolName;
  onPress: () => void;
  disabled: boolean;
}) {
  const colors = useColors();
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${value}`}
      accessibilityState={{ disabled }}
      style={[local.field, { borderBottomColor: colors.line }]}
    >
      <Icon name={icon} color={colors.accent} size={21} />
      <Text style={[local.fieldLabel, { color: colors.text }]}>{label}</Text>
      <Text style={[local.fieldValue, { color: colors.muted }]}>{value}</Text>
      <Icon name="chevron.right" color={colors.muted} size={12} />
    </Pressable>
  );
}

function Form({ overview, initial }: { overview: Overview; initial?: TransactionDetail }) {
  const { request, refresh } = useSession();
  const router = useRouter();
  const colors = useColors();
  const [base, setBase] = useState(initial);
  const [draft, setDraft] = useState(() => makeDraft(overview, initial));
  const initialDraft = useRef(draft);
  const [picker, setPicker] = useState<Picker>();
  const [showDate, setShowDate] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const [missing, setMissing] = useState(false);
  const [sending, setSending] = useState(false);
  const [uncertain, setUncertain] = useState<{ input: TransactionInput; key: string }>();
  const saving = useRef(false);

  const walletOptions = overview.wallets.filter(
    (wallet) =>
      !wallet.archivedAt || wallet.id === base?.walletId || wallet.id === base?.toWalletId,
  );
  const categoryOptions = overview.categories.filter(
    (category) =>
      category.kind === draft.type && (!category.archivedAt || category.id === base?.categoryId),
  );
  const label = picker === 'categoryId' ? 'Danh mục' : picker === 'toWalletId' ? 'Ví đích' : 'Ví';
  const choices =
    picker === 'categoryId'
      ? categoryOptions
      : walletOptions.filter((wallet) => picker === 'walletId' || wallet.id !== draft.walletId);
  const wallet = walletOptions.find((item) => item.id === draft.walletId);
  const destination = walletOptions.find((item) => item.id === draft.toWalletId);
  const category = categoryOptions.find((item) => item.id === draft.categoryId);
  const transfer = draft.type === 'transfer';
  const amount = Number(draft.amount);
  const canSave = Boolean(
    wallet &&
    amount > 0 &&
    amount <= maximumAmount &&
    (transfer ? destination && wallet.id !== destination.id : category),
  );
  const locked = sending || Boolean(uncertain);

  function setField<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function openPicker(field: Picker) {
    Keyboard.dismiss();
    setShowDate(false);
    setPicker(field);
  }

  const cancel = useCallback(() => {
    if (saving.current) return;
    if (picker) {
      setPicker(undefined);
      return;
    }
    const start = initialDraft.current;
    const dirty =
      draft.type !== start.type ||
      draft.amount !== start.amount ||
      draft.walletId !== start.walletId ||
      draft.toWalletId !== start.toWalletId ||
      draft.categoryId !== start.categoryId ||
      draft.note !== start.note ||
      draft.occurredAt.getTime() !== start.occurredAt.getTime();
    if (!uncertain && !dirty) {
      router.back();
      return;
    }
    Alert.alert(
      'Thoát giao dịch?',
      uncertain
        ? 'Yêu cầu có thể đã được lưu. Hãy kiểm tra lịch sử trước khi nhập lại.'
        : 'Nội dung đang nhập sẽ bị bỏ.',
      [
        { text: 'Tiếp tục nhập', style: 'cancel' },
        {
          text: 'Thoát',
          style: 'destructive',
          onPress: () => {
            refresh();
            router.back();
          },
        },
      ],
    );
  }, [draft, picker, refresh, router, uncertain]);

  useFocusEffect(
    useCallback(() => {
      if (!isAndroid) return;
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        cancel();
        return true;
      });
      return () => subscription.remove();
    }, [cancel]),
  );

  function openDatePicker() {
    Keyboard.dismiss();
    if (!isAndroid) {
      setShowDate(!showDate);
      return;
    }
    DateTimePickerAndroid.open({
      mode: 'date',
      value: draft.occurredAt,
      timeZoneName: timezone,
      ...transactionDateRange,
      onValueChange: (_, date) => {
        DateTimePickerAndroid.open({
          mode: 'time',
          value: date,
          timeZoneName: timezone,
          is24Hour: true,
          onValueChange: (_, occurredAt) => setField('occurredAt', occurredAt),
        });
      },
    });
  }

  async function reloadLatest() {
    if (!base || saving.current) return;
    saving.current = true;
    setSending(true);
    try {
      const latest = await loadTransaction(request, base.id);
      Alert.alert(
        'Đã tải bản mới',
        `Bản hiện tại: ${typeNames[latest.type]} · ${money(latest.amount)}.`,
        [
          { text: 'Hủy', style: 'cancel' },
          {
            text: 'Dùng bản mới',
            onPress: () => {
              const next = makeDraft(overview, latest);
              initialDraft.current = next;
              setBase(latest);
              setDraft(next);
              setConflict(false);
              setError(null);
            },
          },
          {
            text: 'Giữ nội dung đã nhập',
            onPress: () => {
              setBase(latest);
              setConflict(false);
              setError(null);
            },
          },
        ],
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setMissing(true);
        setConflict(false);
      }
      setError(err instanceof Error ? err.message : 'Không thể tải giao dịch.');
    } finally {
      saving.current = false;
      setSending(false);
    }
  }

  async function save() {
    if (saving.current || conflict || missing || (!canSave && !uncertain)) return;
    saving.current = true;
    setSending(true);
    setError(null);
    const fields = {
      amount,
      walletId: draft.walletId,
      occurredAt: draft.occurredAt.toISOString(),
      note: draft.note.trim() || null,
    };
    const input: TransactionInput =
      draft.type === 'transfer'
        ? { ...fields, type: 'transfer', toWalletId: draft.toWalletId }
        : { ...fields, type: draft.type, categoryId: draft.categoryId };
    const attempt = uncertain ?? { input, key: randomUUID() };
    try {
      if (base) await editTransaction(request, base.id, base.revision, input);
      else await createTransaction(request, attempt.input, attempt.key);
      Keyboard.dismiss();
      refresh();
      router.back();
    } catch (err) {
      const status = err instanceof ApiError ? err.status : undefined;
      if (!base && (status === 0 || (status !== undefined && status >= 500))) {
        setUncertain(attempt);
        setError('Chưa xác nhận được giao dịch đã lưu. Thử lại để kiểm tra và tránh lưu trùng.');
      } else {
        setUncertain(undefined);
        if (status === 409 && base) setConflict(true);
        if (status === 404) {
          refresh();
          if (base) setConflict(true);
        }
        setError(err instanceof Error ? err.message : 'Không thể lưu giao dịch.');
      }
    } finally {
      saving.current = false;
      setSending(false);
    }
  }

  const saveDisabled = conflict || missing || sending || (!uncertain && !canSave);
  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.bg }]}
      edges={isAndroid ? ['top', 'bottom'] : ['bottom']}
    >
      <View style={local.toolbar}>
        <Pressable
          onPress={cancel}
          disabled={sending}
          accessibilityRole="button"
          style={local.toolbarButton}
        >
          <Text style={[local.toolbarLabel, { color: colors.accent }]}>
            {picker ? 'Quay lại' : 'Hủy'}
          </Text>
        </Pressable>
        <Text accessibilityRole="header" style={[local.toolbarTitle, { color: colors.text }]}>
          {picker ? label : base ? 'Sửa giao dịch' : 'Thêm giao dịch'}
        </Text>
        {!picker ? (
          <Pressable
            onPress={() => void save()}
            disabled={saveDisabled}
            accessibilityRole="button"
            accessibilityState={{ disabled: saveDisabled, busy: sending }}
            style={local.toolbarButton}
          >
            {sending ? (
              <ActivityIndicator color={colors.accent} />
            ) : (
              <Text
                style={[
                  local.toolbarLabel,
                  { color: colors.accent, opacity: saveDisabled ? 0.46 : 1 },
                ]}
              >
                {uncertain ? 'Thử lại' : 'Lưu'}
              </Text>
            )}
          </Pressable>
        ) : (
          <View style={local.toolbarButton} />
        )}
      </View>
      <KeyboardAvoidingView behavior={isAndroid ? undefined : 'padding'} style={styles.screen}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={isAndroid ? 'on-drag' : 'interactive'}
          contentContainerStyle={styles.page}
        >
          {picker ? (
            <View style={[styles.section, { backgroundColor: colors.surface }]}>
              {choices.length === 0 && (
                <Text style={[styles.emptyText, { color: colors.muted }]}>
                  {picker === 'categoryId'
                    ? 'Tạo danh mục trên Monetra web.'
                    : 'Tạo ví trên Monetra web.'}
                </Text>
              )}
              {choices.map((option) => (
                <Pressable
                  key={option.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: option.id === draft[picker] }}
                  style={[local.field, { borderBottomColor: colors.line }]}
                  onPress={() => {
                    setField(picker, option.id);
                    if (picker === 'walletId' && option.id === draft.toWalletId)
                      setField('toWalletId', '');
                    setPicker(undefined);
                  }}
                >
                  <Text style={[local.fieldLabel, { color: colors.text }]}>
                    {option.name}
                    {option.archivedAt ? ' (đã lưu trữ)' : ''}
                  </Text>
                  {option.id === draft[picker] && (
                    <Icon name="checkmark" color={colors.accent} size={18} />
                  )}
                </Pressable>
              ))}
            </View>
          ) : (
            <>
              {error && (
                <Message
                  text={error}
                  action={conflict ? 'Tải bản mới' : undefined}
                  onAction={conflict && !sending ? () => void reloadLatest() : undefined}
                />
              )}
              <SegmentedControl
                values={transactionTypes.map((type) => typeNames[type])}
                selectedIndex={transactionTypes.indexOf(draft.type)}
                enabled={!locked}
                accessibilityLabel="Loại giao dịch"
                appearance={colors.dark ? 'dark' : 'light'}
                tintColor={colors.accent}
                activeFontStyle={{ color: colors.onAccent, fontWeight: '600' }}
                style={local.segments}
                onChange={(event) => {
                  const next = transactionTypes[event.nativeEvent.selectedSegmentIndex];
                  if (next && next !== draft.type)
                    setDraft((value) => ({ ...value, type: next, categoryId: '' }));
                }}
              />
              <View
                style={[
                  local.amount,
                  { backgroundColor: colors.surface, borderColor: colors.line },
                ]}
              >
                <Text
                  accessibilityElementsHidden
                  style={[local.amountLabel, { color: colors.muted }]}
                >
                  Số tiền
                </Text>
                <View style={local.amountLine}>
                  <TextInput
                    accessibilityLabel="Số tiền, đồng Việt Nam"
                    value={draft.amount ? formatNumber(amount) : ''}
                    onChangeText={(value) =>
                      setField('amount', value.replace(/\D/g, '').slice(0, 12))
                    }
                    editable={!locked}
                    placeholder="0"
                    placeholderTextColor={colors.muted}
                    keyboardType="number-pad"
                    inputAccessoryViewID={isAndroid ? undefined : numericAccessory}
                    returnKeyType="done"
                    style={[local.amountText, { color: colors.text }]}
                  />
                  <Text
                    style={[local.currency, { color: colors.text }]}
                    accessibilityElementsHidden
                  >
                    ₫
                  </Text>
                </View>
              </View>
              <View style={[styles.section, { backgroundColor: colors.surface }]}>
                <Field
                  label={transfer ? 'Ví nguồn' : 'Ví'}
                  value={wallet?.name ?? 'Chọn ví'}
                  icon="wallet.bifold"
                  onPress={() => openPicker('walletId')}
                  disabled={locked}
                />
                {transfer ? (
                  <Field
                    label="Ví đích"
                    value={destination?.name ?? 'Chọn ví'}
                    icon="arrow.left.arrow.right"
                    onPress={() => openPicker('toWalletId')}
                    disabled={locked}
                  />
                ) : (
                  <Field
                    label="Danh mục"
                    value={category?.name ?? 'Chọn danh mục'}
                    icon="tag"
                    onPress={() => openPicker('categoryId')}
                    disabled={locked}
                  />
                )}
                <Field
                  label="Thời gian"
                  value={formatFullDate(draft.occurredAt)}
                  icon="calendar"
                  onPress={openDatePicker}
                  disabled={locked}
                />
                {showDate && (
                  <DateTimePicker
                    value={draft.occurredAt}
                    timeZoneName={timezone}
                    mode="datetime"
                    display="spinner"
                    locale="vi-VN"
                    disabled={locked}
                    themeVariant={colors.dark ? 'dark' : 'light'}
                    {...transactionDateRange}
                    onValueChange={(_, value) => setField('occurredAt', value)}
                  />
                )}
              </View>
              <View style={[local.note, { backgroundColor: colors.surface }]}>
                <Icon name="note.text" color={colors.accent} size={20} />
                <TextInput
                  accessibilityLabel="Ghi chú"
                  value={draft.note}
                  onChangeText={(text) => setField('note', text)}
                  placeholder="Ghi chú"
                  placeholderTextColor={colors.muted}
                  multiline
                  maxLength={255}
                  editable={!locked}
                  style={[local.noteInput, { color: colors.text }]}
                />
              </View>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
      {!isAndroid && (
        <InputAccessoryView nativeID={numericAccessory} backgroundColor={colors.surface}>
          <Pressable
            onPress={() => Keyboard.dismiss()}
            accessibilityRole="button"
            style={local.accessory}
          >
            <Text style={[local.toolbarLabel, { color: colors.accent }]}>Xong</Text>
          </Pressable>
        </InputAccessoryView>
      )}
    </SafeAreaView>
  );
}

export default function EditTransaction() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { overview, overviewError, request, refresh } = useSession();
  const [detail, setDetail] = useState<TransactionDetail>();
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const router = useRouter();
  const colors = useColors();

  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    setError(null);
    void loadTransaction(request, id, controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setDetail(data);
      },
      (err: Error) => {
        if (!controller.signal.aborted) setError(err.message);
      },
    );
    return () => controller.abort();
  }, [id, request, attempt]);

  const ready =
    overview && (id ? detail?.id === id : overview.wallets.some((wallet) => !wallet.archivedAt));
  if (ready)
    return <Form key={id ?? 'new'} overview={overview} initial={id ? detail : undefined} />;

  const message = error ?? overviewError;
  const needsWallet = Boolean(overview && !id);
  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.bg }]}
      edges={isAndroid ? ['top', 'bottom'] : ['bottom']}
    >
      <View style={local.toolbar}>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          style={local.toolbarButton}
        >
          <Text style={[local.toolbarLabel, { color: colors.accent }]}>Hủy</Text>
        </Pressable>
      </View>
      <CenterState
        text={
          message ??
          (needsWallet
            ? 'Tạo ví trên Monetra web để bắt đầu ghi giao dịch.'
            : 'Đang tải dữ liệu giao dịch…')
        }
        loading={!message && !needsWallet}
        retry={
          message
            ? () => {
                refresh();
                setAttempt((value) => value + 1);
              }
            : undefined
        }
      />
    </SafeAreaView>
  );
}

const local = StyleSheet.create({
  toolbar: {
    paddingTop: 16,
    paddingHorizontal: 8,
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  toolbarButton: {
    minWidth: 64,
    minHeight: 44,
    paddingHorizontal: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolbarTitle: { flex: 1, textAlign: 'center', fontSize: 19, fontWeight: '700' },
  toolbarLabel: { fontSize: 16, fontWeight: '700' },
  segments: { minHeight: 42 },
  amount: {
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    alignItems: 'center',
  },
  amountLabel: { fontSize: 14, fontWeight: '600' },
  amountLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  amountText: {
    minWidth: 28,
    flexShrink: 1,
    paddingVertical: 8,
    textAlign: 'center',
    fontSize: 34,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  currency: { fontSize: 28, fontWeight: '700' },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 53,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  fieldLabel: { flex: 1, fontSize: 16, fontWeight: '500' },
  fieldValue: { fontSize: 15, maxWidth: '52%', textAlign: 'right' },
  note: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    paddingHorizontal: 14,
    gap: 8,
  },
  noteInput: { flex: 1, minHeight: 46, fontSize: 16, paddingVertical: 12 },
  accessory: { minHeight: 44, justifyContent: 'center', alignItems: 'flex-end', paddingRight: 16 },
});
