import { redirect } from 'next/navigation';
import { z } from 'zod';
import { ReportsView } from '@/features/reports/components/reports-view';
import { periodPresetSchema, reportFilterSchema } from '@/features/reports/schema';
import { getReportData } from '@/features/reports/service';
import { listWallets } from '@/features/wallets/service';
import type { PeriodPreset } from '@/lib/date';
import { getSessionUserId } from '@/lib/session';

interface PageProps {
  searchParams: Promise<{
    preset?: string | string[];
    from?: string | string[];
    to?: string | string[];
    walletId?: string | string[];
  }>;
}

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function isValidYmd(value: string | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d!));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m! - 1 && dt.getUTCDate() === d;
}

const uuidSchema = z.string().uuid();

export default async function ReportsPage({ searchParams }: PageProps) {
  const userId = await getSessionUserId();
  if (!userId) redirect('/login');

  const sp = await searchParams;
  const parsedPreset = periodPresetSchema.safeParse(firstParam(sp.preset));
  const preset: PeriodPreset = parsedPreset.success ? parsedPreset.data : 'this_month';

  const parsedWallet = uuidSchema.safeParse(firstParam(sp.walletId));
  const walletId = parsedWallet.success ? parsedWallet.data : undefined;

  const rawFrom = firstParam(sp.from);
  const rawTo = firstParam(sp.to);
  let from = isValidYmd(rawFrom) ? rawFrom : undefined;
  let to = isValidYmd(rawTo) ? rawTo : undefined;
  if (from && to && from > to) {
    from = undefined;
    to = undefined;
  }

  const candidate = { preset, from, to, walletId };
  const validated = reportFilterSchema.safeParse(candidate);
  const filter = validated.success ? validated.data : { preset: 'this_month' as const };

  const [report, wallets] = await Promise.all([
    getReportData(userId, filter),
    listWallets(userId),
  ]);

  return (
    <ReportsView
      report={report}
      wallets={wallets}
      preset={filter.preset}
      from={filter.from}
      to={filter.to}
      walletId={filter.walletId}
    />
  );
}
