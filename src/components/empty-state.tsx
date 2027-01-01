import { Inbox } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}

export function EmptyState({ title, description, action, icon }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-subtle)] px-6 py-11 text-center backdrop-blur-md">
      <div className="mb-3.5 flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--glass-border)] bg-[var(--surface)] text-[var(--muted)] shadow-xs backdrop-blur-md">
        {icon ?? <Inbox className="h-5 w-5 stroke-[1.75]" />}
      </div>
      <p className="text-[0.9375rem] font-semibold tracking-tight text-[var(--text)]">{title}</p>
      <p className="mt-1 max-w-xs text-sm leading-relaxed text-[var(--muted)]">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
