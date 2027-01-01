import { redirect } from 'next/navigation';
import { z } from 'zod';
import { ReportsView } from '@/features/reports/components/reports-view';
import { periodPresetSchema, reportFilterSchema } from '@/features/reports/schema';
import { getCalendarData, getReportData } from '@/features/reports/service';
import { CalendarView } from '@/features/reports/components/calendar-view';
import { listCategories } from '@/features/categories/service';
import { listWalletOptions } from '@/features/wallets/service';
import { formatDateYmd, isValidYmd, type PeriodPreset } from '@/lib/date';
import { getSessionUserId } from '@/lib/session';

interface PageProps {
  searchParams: Promise<{
    view?: string | string[];
    date?: string | string[];
    categoryId?: string | string[];
    preset?: string | string[];
    from?: string | string[];
    to?: string | string[];
    walletId?: string | string[];
  }>;
}

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

const uuidSchema = z.string().uuid();

export default async function ReportsPage({ searchParams }: PageProps) {
  const userId = await getSessionUserId();
  if (!userId) redirect('/login');

  const sp = await searchParams;
  const parsedPreset = periodPresetSchema.safeParse(firstParam(sp.preset));
  const preset: PeriodPreset = parsedPreset.success ? parsedPreset.data : 'this_month';

  const parsedWallet = uuidSchema.safeParse(firstParam(sp.walletId));
  const calendar = firstParam(sp.view) === 'calendar';
  const wallets = await listWalletOptions(userId, true);
  const walletId = wallets.find((w) => w.id === parsedWallet.data)?.id;

  if (calendar) {
    const categories = await listCategories(userId, { includeArchived: true });
    const categoryId = categories.find((c) => c.id === firstParam(sp.categoryId))?.id;
    const rawDate = firstParam(sp.date);
    const date = isValidYmd(rawDate) ? rawDate : formatDateYmd(new Date());
    const data = await getCalendarData(userId, date, walletId, categoryId);
    return <CalendarView data={data} date={date} wallets={wallets} categories={categories} />;
  }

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

  const report = await getReportData(userId, filter);

  return (
    <ReportsView
      report={report}
      wallets={wallets.filter((w) => !w.archivedAt || w.id === walletId)}
      preset={filter.preset}
      from={filter.from}
      to={filter.to}
      walletId={filter.walletId}
    />
  );
}
