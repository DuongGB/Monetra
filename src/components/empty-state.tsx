import { Inbox } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}

export function EmptyState({ title, description, action, icon }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-white/70 px-6 py-10 text-center dark:border-stone-800 dark:bg-stone-900/50">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-stone-100 text-stone-500 dark:bg-stone-800 dark:text-stone-400">
        {icon ?? <Inbox className="h-5 w-5" />}
      </div>
      <p className="text-base font-semibold text-stone-900 dark:text-stone-100">{title}</p>
      <p className="mt-1 max-w-sm text-sm text-stone-600 dark:text-stone-400">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
