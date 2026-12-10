import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ApiError, deleteTransaction, loadTransaction } from '../../src/client';
import type { TransactionDetail } from '../../src/contract';
import { formatFullDate, money, typeNames } from '../../src/format';
import { useSession } from '../../src/session';
import { Button, CenterState, Message, styles, useColors } from '../../src/ui';

function DetailRow({ label, value }: { label: string; value: string }) {
  const colors = useColors();
  return (
    <View style={[local.detailRow, { borderBottomColor: colors.line }]}>
      <Text style={[local.label, { color: colors.muted }]}>{label}</Text>
      <Text style={[local.value, { color: colors.text }]}>{value}</Text>
    </View>
  );
}

export default function TransactionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { request, refresh, refreshVersion } = useSession();
  const [detail, setDetail] = useState<TransactionDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [loading, setLoading] = useState(true);
  const deleting = useRef(false);
  const router = useRouter();
  const colors = useColors();

  useFocusEffect(
    useCallback(() => {
      const controller = new AbortController();
      setLoading(true);
      setError(null);
      void loadTransaction(request, id, controller.signal)
        .then(
          (data) => {
            if (!controller.signal.aborted) setDetail(data);
          },
          (err: Error) => {
            if (controller.signal.aborted) return;
            if (err instanceof ApiError && err.status === 404) setDetail(null);
            setError(err.message);
          },
        )
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
      return () => controller.abort();
    }, [id, request, refreshVersion]),
  );

  function confirmDelete() {
    if (!detail || deleting.current) return;
    const { id: transactionId, revision } = detail;
    Alert.alert('Xóa giao dịch?', 'Số dư ví sẽ được cập nhật trên iPhone và Monetra web.', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: () => void deleteConfirmed(transactionId, revision),
      },
    ]);
  }

  async function deleteConfirmed(transactionId: string, revision: number) {
    if (deleting.current) return;
    deleting.current = true;
    setPending(true);
    setError(null);
    try {
      await deleteTransaction(request, transactionId, revision);
      refresh();
      router.back();
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setDetail(null);
        refresh();
      }
      setError(err instanceof Error ? err.message : 'Không thể xóa giao dịch.');
    } finally {
      deleting.current = false;
      setPending(false);
    }
  }

  if (!detail)
    return (
      <CenterState
        loading={loading}
        text={error ?? 'Đang tải giao dịch…'}
        retry={error ? refresh : undefined}
      />
    );

  const sign = detail.type === 'expense' ? '−' : detail.type === 'income' ? '+' : '';
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.bg }]} edges={['bottom']}>
      <ScrollView
        contentContainerStyle={styles.page}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={refresh} tintColor={colors.accent} />
        }
      >
        {error && <Message text={error} action="Tải lại" onAction={refresh} />}
        <View style={[local.hero, { backgroundColor: colors.surface }]}>
          <Text style={{ color: colors.muted, fontSize: 16 }}>{typeNames[detail.type]}</Text>
          <Text
            accessibilityRole="header"
            style={[
              styles.title,
              { color: detail.type === 'income' ? colors.income : colors.text },
            ]}
          >
            {sign}
            {money(detail.amount)}
          </Text>
        </View>
        <View style={[styles.section, { backgroundColor: colors.surface }]}>
          <DetailRow
            label={detail.type === 'transfer' ? 'Ví nguồn' : 'Ví'}
            value={detail.walletName}
          />
          {detail.toWalletName && <DetailRow label="Ví đích" value={detail.toWalletName} />}
          {detail.categoryName && <DetailRow label="Danh mục" value={detail.categoryName} />}
          <DetailRow label="Thời gian" value={formatFullDate(detail.occurredAt)} />
          {detail.note && <DetailRow label="Ghi chú" value={detail.note} />}
        </View>
        <Button
          label="Chỉnh sửa"
          icon="pencil"
          disabled={pending || loading}
          onPress={() =>
            router.push({
              pathname: '/transaction/edit',
              params: { id: detail.id },
            })
          }
        />
        <Pressable
          accessibilityRole="button"
          disabled={pending || loading || Boolean(error)}
          onPress={confirmDelete}
          style={local.deleteButton}
        >
          <Text
            style={{
              color: colors.error,
              opacity: pending || loading || error ? 0.55 : 1,
              fontWeight: '700',
              fontSize: 16,
            }}
          >
            {pending ? 'Đang xóa…' : 'Xóa giao dịch'}
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const local = StyleSheet.create({
  hero: { padding: 18, borderRadius: 16, gap: 7 },
  detailRow: {
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 4,
  },
  label: { fontSize: 14 },
  value: { fontSize: 17, fontWeight: '500' },
  deleteButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
