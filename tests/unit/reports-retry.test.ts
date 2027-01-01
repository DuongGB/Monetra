import { Children, isValidElement } from 'react';
import { expect, it, vi } from 'vitest';
import ReportError from '@/app/(app)/reports/error';

it('requests fresh report data when the user retries a failed read', () => {
  const actions = { reset: vi.fn(), retry: vi.fn() };
  const fallback = ReportError(actions);
  const button = Children.toArray(fallback.props.children).find(
    (child) => isValidElement(child) && child.type === 'button',
  );
  if (!isValidElement<{ onClick: () => void }>(button)) throw new Error('Missing retry button');
  button.props.onClick();
  expect(actions.retry).toHaveBeenCalledOnce();
});
