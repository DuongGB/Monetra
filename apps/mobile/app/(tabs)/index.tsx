import { useRouter } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useChoiceSheet } from '../../src/choice-sheet';
import type { Wallet } from '../../src/contract';
import { money } from '../../src/format';
import { useSession } from '../../src/session';
import {
  Button,
  CenterState,
  Icon,
  IconButton,
  Message,
  SectionTitle,
  styles,
  TransactionRow,
  useColors,
  type SymbolName,
} from '../../src/ui';

const walletIcons: Record<Wallet['type'], SymbolName> = {
  cash: 'banknote',
  bank: 'building.columns',
  ewallet: 'wallet.bifold',
  credit_card: 'creditcard',
};

export default function OverviewScreen() {
  const { account, overview, overviewError, overviewLoading, refresh, signOut } = useSession();
  const [hiddenOverride, setHiddenOverride] = useState<boolean>();
  const router = useRouter();
  const colors = useColors();
  const { open, dialog } = useChoiceSheet();
  const hidden = hiddenOverride ?? overview?.preferences.hideBalancesByDefault ?? false;
  const wallets = overview?.wallets.filter((wallet) => !wallet.archivedAt) ?? [];

  function showAccount() {
    open({
      title: account?.name ?? 'Tài khoản',
      message: account?.email,
      options: [
        {
          label: 'Đăng xuất',
          destructive: true,
          onPress: () => {
            void signOut().catch(() => undefined);
          },
        },
      ],
    });
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.bg }]} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.page}
        refreshControl={
          <RefreshControl
            refreshing={overviewLoading}
            onRefresh={refresh}
            tintColor={colors.accent}
            colors={[colors.accent]}
          />
        }
      >
        <View style={local.brandRow}>
          <Text style={[local.brand, { color: colors.accent }]}>Monetra</Text>
          <IconButton label="Tài khoản" icon="person.crop.circle" onPress={showAccount} />
        </View>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
          Tổng quan
        </Text>
        {overviewError && <Message text={overviewError} action="Thử lại" onAction={refresh} />}
        {!overview && !overviewError && <CenterState text="Đang tải số dư…" loading />}
        {overview && (
          <>
            <View
              style={[local.balanceCard, { backgroundColor: colors.dark ? '#174533' : '#0a3d2b' }]}
            >
              <View style={local.balanceHeader}>
                <Text style={local.balanceLabel}>Tổng số dư</Text>
                <IconButton
                  label={hidden ? 'Hiện số dư' : 'Ẩn số dư'}
                  onPress={() => setHiddenOverride(!hidden)}
                  icon={hidden ? 'eye.slash' : 'eye'}
                  color="#ffffff"
                />
              </View>
              <Text accessibilityLabel={hidden ? 'Số dư đã ẩn' : undefined} style={local.balance}>
                {hidden ? '••••••' : money(overview.totalBalance)}
              </Text>
            </View>
            <Button
              label="Thêm giao dịch"
              icon="plus"
              disabled={wallets.length === 0}
              onPress={() => router.push('/transaction/edit')}
            />
            <View style={[styles.section, { backgroundColor: colors.surface }]}>
              <SectionTitle>Ví của bạn</SectionTitle>
              {wallets.length === 0 && (
                <Text style={[styles.emptyText, { color: colors.muted }]}>
                  Tạo ví trên Monetra web để bắt đầu ghi giao dịch.
                </Text>
              )}
              {wallets.map((wallet, index) => (
                <View
                  key={wallet.id}
                  style={[
                    styles.row,
                    index > 0 && {
                      borderTopColor: colors.line,
                      borderTopWidth: StyleSheet.hairlineWidth,
                    },
                  ]}
                >
                  <Icon name={walletIcons[wallet.type]} color={colors.accent} size={21} />
                  <Text style={[styles.textColumn, styles.rowTitle, { color: colors.text }]}>
                    {wallet.name}
                  </Text>
                  <Text
                    accessibilityLabel={hidden ? 'Số dư đã ẩn' : undefined}
                    style={[styles.rowAmount, { color: colors.text }]}
                  >
                    {hidden ? '••••••' : money(wallet.balance)}
                  </Text>
                </View>
              ))}
            </View>
            <View style={[styles.section, { backgroundColor: colors.surface }]}>
              <SectionTitle>Giao dịch gần đây</SectionTitle>
              {overview.recent.length === 0 && (
                <Text style={[styles.emptyText, { color: colors.muted }]}>
                  Chưa có giao dịch nào.
                </Text>
              )}
              {overview.recent.map((item, index) => (
                <View
                  key={item.id}
                  style={
                    index > 0 && {
                      borderTopColor: colors.line,
                      borderTopWidth: StyleSheet.hairlineWidth,
                    }
                  }
                >
                  <TransactionRow
                    item={item}
                    onPress={() =>
                      router.push({ pathname: '/transaction/[id]', params: { id: item.id } })
                    }
                  />
                </View>
              ))}
            </View>
          </>
        )}
      </ScrollView>
      {dialog}
    </SafeAreaView>
  );
}

const local = StyleSheet.create({
  brandRow: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brand: { fontSize: 21, fontWeight: '700', letterSpacing: -0.4 },
  balanceCard: { borderRadius: 16, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 20 },
  balanceHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  balanceLabel: { color: '#edf5ee', fontSize: 17, flexShrink: 1 },
  balance: {
    color: '#ffffff',
    fontSize: 34,
    fontWeight: '700',
    letterSpacing: -0.65,
    fontVariant: ['tabular-nums'],
  },
});
