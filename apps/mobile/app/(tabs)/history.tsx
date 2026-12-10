import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useChoiceSheet } from '../../src/choice-sheet';
import { loadTransactions, type Filters } from '../../src/client';
import type { TransactionPage } from '../../src/contract';
import { monthKey, monthLabel, timezone, transactionTypes, typeNames } from '../../src/format';
import { useSession } from '../../src/session';
import { Button, Icon, IconButton, Message, styles, TransactionRow, useColors } from '../../src/ui';

const monthRange = {
  minimumDate: new Date('1901-01-01T00:00:00+07:00'),
  maximumDate: new Date('2100-12-31T23:59:59+07:00'),
};

function Filter({
  label,
  active,
  onPress,
}: {
  label: string;
  active?: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[
        local.filter,
        { backgroundColor: active ? colors.subtle : colors.surface, borderColor: colors.line },
      ]}
    >
      <Text
        style={{ color: active ? colors.accent : colors.text, fontSize: 14, fontWeight: '600' }}
      >
        {label}
      </Text>
      <Icon name="chevron.down" color={colors.muted} size={11} />
    </Pressable>
  );
}

function HistoryFeed({ filters }: { filters: Filters }) {
  const { request, refreshVersion, refresh } = useSession();
  const [page, setPage] = useState<TransactionPage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const nextRequest = useRef<AbortController | null>(null);
  const router = useRouter();
  const colors = useColors();

  useEffect(() => {
    const controller = new AbortController();
    nextRequest.current?.abort();
    nextRequest.current = null;
    setLoadingMore(false);
    setLoading(true);
    setError(null);
    void loadTransactions(request, filters, undefined, controller.signal)
      .then(
        (data) => {
          if (!controller.signal.aborted) setPage(data);
        },
        (err: Error) => {
          if (!controller.signal.aborted) setError(err.message);
        },
      )
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => {
      controller.abort();
      nextRequest.current?.abort();
    };
  }, [filters, refreshVersion, request]);

  async function loadMore() {
    if (!page?.nextCursor || nextRequest.current || loading) return;
    const controller = new AbortController();
    nextRequest.current = controller;
    setLoadingMore(true);
    setError(null);
    try {
      const next = await loadTransactions(request, filters, page.nextCursor, controller.signal);
      if (controller.signal.aborted) return;
      const seen = new Set(page.items.map((item) => item.id));
      setPage({
        items: [...page.items, ...next.items.filter((item) => !seen.has(item.id))],
        nextCursor: next.nextCursor,
      });
    } catch (err) {
      if (!controller.signal.aborted)
        setError(err instanceof Error ? err.message : 'Không thể tải giao dịch.');
    } finally {
      if (!controller.signal.aborted) {
        nextRequest.current = null;
        setLoadingMore(false);
      }
    }
  }

  return (
    <FlatList
      contentContainerStyle={local.feed}
      refreshing={loading}
      onRefresh={refresh}
      data={page?.items ?? []}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => (
        <TransactionRow
          item={item}
          onPress={() =>
            router.push({
              pathname: '/transaction/[id]',
              params: { id: item.id },
            })
          }
        />
      )}
      ItemSeparatorComponent={() => (
        <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.line }} />
      )}
      ListHeaderComponent={
        error ? <Message text={error} action="Thử lại" onAction={refresh} /> : undefined
      }
      ListEmptyComponent={
        loading || error ? undefined : (
          <Text style={[styles.emptyText, { color: colors.muted }]}>
            Chưa có giao dịch phù hợp.
          </Text>
        )
      }
      ListFooterComponent={
        page?.nextCursor ? (
          <View style={local.footer}>
            {loadingMore ? (
              <ActivityIndicator color={colors.accent} />
            ) : (
              <Pressable
                onPress={() => void loadMore()}
                accessibilityRole="button"
                style={local.more}
              >
                <Text style={{ color: colors.accent, fontWeight: '700' }}>Tải thêm</Text>
              </Pressable>
            )}
          </View>
        ) : undefined
      }
    />
  );
}

export default function HistoryScreen() {
  const { overview } = useSession();
  const [filters, setFilters] = useState<Filters>({});
  const [monthPicker, setMonthPicker] = useState(false);
  const [date, setDate] = useState(() => new Date());
  const router = useRouter();
  const colors = useColors();
  const wallets = overview?.wallets ?? [];
  const activeWallet = wallets.find((wallet) => wallet.id === filters.walletId);
  const { open, dialog } = useChoiceSheet();

  function selectWallet() {
    const setWallet = (walletId?: string) => setFilters((value) => ({ ...value, walletId }));
    open({
      title: 'Ví',
      options: [
        { label: 'Tất cả ví', selected: !filters.walletId, onPress: () => setWallet() },
        ...wallets.map((wallet) => ({
          label: wallet.name + (wallet.archivedAt ? ' (đã lưu trữ)' : ''),
          selected: wallet.id === filters.walletId,
          onPress: () => setWallet(wallet.id),
        })),
      ],
    });
  }

  function selectType() {
    const setType = (type?: Filters['type']) => setFilters((value) => ({ ...value, type }));
    open({
      title: 'Loại giao dịch',
      options: [
        { label: 'Tất cả loại', selected: !filters.type, onPress: () => setType() },
        ...transactionTypes.map((type) => ({
          label: typeNames[type],
          selected: type === filters.type,
          onPress: () => setType(type),
        })),
      ],
    });
  }

  function setMonth(month?: string) {
    setFilters((value) => ({ ...value, month }));
    setMonthPicker(false);
  }

  function openMonthPicker() {
    const selectedDate = filters.month
      ? new Date(`${filters.month}-15T12:00:00+07:00`)
      : new Date();
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: selectedDate,
        mode: 'date',
        timeZoneName: timezone,
        ...monthRange,
        positiveButton: { label: 'Chọn tháng' },
        neutralButton: { label: 'Tất cả tháng' },
        onValueChange: (_, next) => setMonth(monthKey(next)),
        onNeutralButtonPress: () => setMonth(),
      });
      return;
    }
    setDate(selectedDate);
    setMonthPicker(true);
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.bg }]} edges={['top']}>
      <View style={local.header}>
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: colors.text, flexShrink: 1 }]}
        >
          Giao dịch
        </Text>
        {overview?.wallets.some((wallet) => !wallet.archivedAt) && (
          <IconButton
            label="Thêm giao dịch"
            icon="plus"
            onPress={() => router.push('/transaction/edit')}
          />
        )}
      </View>
      <View style={local.filters}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={local.filterContent}
        >
          <Filter
            label={filters.month ? monthLabel(filters.month) : 'Tất cả tháng'}
            active={Boolean(filters.month)}
            onPress={openMonthPicker}
          />
          <Filter
            label={activeWallet?.name ?? 'Tất cả ví'}
            active={Boolean(filters.walletId)}
            onPress={selectWallet}
          />
          <Filter
            label={filters.type ? typeNames[filters.type] : 'Tất cả loại'}
            active={Boolean(filters.type)}
            onPress={selectType}
          />
        </ScrollView>
      </View>
      <HistoryFeed key={JSON.stringify(filters)} filters={filters} />
      {dialog}
      {monthPicker && (
        <Modal
          visible={monthPicker}
          presentationStyle="pageSheet"
          animationType="slide"
          onRequestClose={() => setMonthPicker(false)}
        >
          <SafeAreaView style={[styles.screen, { backgroundColor: colors.bg }]}>
            <ScrollView contentContainerStyle={styles.page}>
              <View style={local.header}>
                <Text
                  accessibilityRole="header"
                  style={[styles.title, { color: colors.text, flexShrink: 1 }]}
                >
                  Chọn tháng
                </Text>
                <IconButton label="Đóng" icon="xmark" onPress={() => setMonthPicker(false)} />
              </View>
              <DateTimePicker
                value={date}
                mode="date"
                display="spinner"
                locale="vi-VN"
                themeVariant={colors.dark ? 'dark' : 'light'}
                timeZoneName={timezone}
                {...monthRange}
                onValueChange={(_, next) => setDate(next)}
              />
              <Button label={monthLabel(monthKey(date))} onPress={() => setMonth(monthKey(date))} />
              <Pressable accessibilityRole="button" style={local.more} onPress={() => setMonth()}>
                <Text style={{ color: colors.accent, fontWeight: '700' }}>Tất cả tháng</Text>
              </Pressable>
            </ScrollView>
          </SafeAreaView>
        </Modal>
      )}
    </SafeAreaView>
  );
}

const local = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 50,
    marginHorizontal: 16,
    marginTop: 8,
  },
  filters: { minHeight: 55 },
  filterContent: { gap: 8, paddingHorizontal: 16, paddingVertical: 6, alignItems: 'center' },
  filter: {
    minHeight: 44,
    maxWidth: 240,
    paddingHorizontal: 12,
    borderRadius: 22,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  feed: { paddingHorizontal: 16, paddingVertical: 8, flexGrow: 1 },
  footer: { paddingTop: 8 },
  more: { minHeight: 44, justifyContent: 'center', alignItems: 'center' },
});
