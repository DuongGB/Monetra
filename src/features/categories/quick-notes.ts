export const MAX_QUICK_NOTES_PER_CATEGORY = 20;
export const MAX_QUICK_NOTE_LENGTH = 60;
export const MAX_TRANSACTION_NOTE_LENGTH = 255;

function normalizeKey(value: string): string {
  return value.trim().toLocaleLowerCase('vi');
}

export function normalizeQuickNotes(notes: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of notes) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const key = normalizeKey(trimmed);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }
  return result;
}

export function hasQuickNote(notes: readonly string[], candidate: string): boolean {
  const key = normalizeKey(candidate);
  if (!key) return false;
  return notes.some((item) => normalizeKey(item) === key);
}

export function isQuickNoteInTransactionNote(currentNote: string, chip: string): boolean {
  const key = normalizeKey(chip);
  if (!key) return false;
  return currentNote
    .split(',')
    .map((segment) => normalizeKey(segment))
    .some((segment) => segment === key);
}

export type AppendQuickNoteResult = {
  next: string;
  status: 'added' | 'duplicate' | 'too_long';
};

export function appendQuickNote(
  currentNote: string,
  chip: string,
  maxLength = MAX_TRANSACTION_NOTE_LENGTH,
): AppendQuickNoteResult {
  const trimmedChip = chip.trim();
  if (!trimmedChip) {
    return { next: currentNote, status: 'duplicate' };
  }

  if (isQuickNoteInTransactionNote(currentNote, trimmedChip)) {
    return { next: currentNote, status: 'duplicate' };
  }

  const trimmedCurrent = currentNote.trim().replace(/,\s*$/, '').trim();
  if (!trimmedCurrent) {
    if (trimmedChip.length > maxLength) {
      return { next: currentNote, status: 'too_long' };
    }
    return { next: trimmedChip, status: 'added' };
  }

  const candidate = `${trimmedCurrent}, ${trimmedChip}`;
  if (candidate.length > maxLength) {
    return { next: currentNote, status: 'too_long' };
  }

  return { next: candidate, status: 'added' };
}
