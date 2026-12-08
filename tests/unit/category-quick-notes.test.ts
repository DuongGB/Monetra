import { describe, expect, it } from 'vitest';
import {
  MAX_QUICK_NOTES_PER_CATEGORY,
  MAX_QUICK_NOTE_LENGTH,
  MAX_TRANSACTION_NOTE_LENGTH,
  appendQuickNote,
  hasQuickNote,
  isQuickNoteInTransactionNote,
  normalizeQuickNotes,
} from '@/features/categories/quick-notes';
import {
  createCategorySchema,
  quickNoteItemSchema,
  quickNotesArraySchema,
  updateCategorySchema,
} from '@/features/categories/schema';

describe('category quick notes helpers', () => {
  it('normalizes by trimming, dropping blanks, and deduplicating case-insensitively with Unicode support', () => {
    expect(
      normalizeQuickNotes(['  Ăn sáng ', '', '   ', 'Cà Phê', 'cà phê', 'ĂN SÁNG', 'Trà sữa']),
    ).toEqual(['Ăn sáng', 'Cà Phê', 'Trà sữa']);
  });

  it('checks membership case-insensitively with trimming', () => {
    expect(hasQuickNote(['Cà phê', 'Ăn trưa'], '  cà Phê ')).toBe(true);
    expect(hasQuickNote(['Cà phê'], 'Trà đá')).toBe(false);
  });

  it('appends to empty, non-empty, and trailing-comma transaction notes cleanly', () => {
    expect(appendQuickNote('', 'Cà phê')).toEqual({ next: 'Cà phê', status: 'added' });
    expect(appendQuickNote('   ', 'Cà phê')).toEqual({ next: 'Cà phê', status: 'added' });
    expect(appendQuickNote('Ăn sáng', 'Cà phê')).toEqual({
      next: 'Ăn sáng, Cà phê',
      status: 'added',
    });
    expect(appendQuickNote('Ăn sáng, ', 'Cà phê')).toEqual({
      next: 'Ăn sáng, Cà phê',
      status: 'added',
    });
  });

  it('detects duplicates case-insensitively across comma-separated segments', () => {
    expect(isQuickNoteInTransactionNote('Ăn sáng, Cà Phê', 'cà phê')).toBe(true);
    expect(isQuickNoteInTransactionNote('Ăn sáng, Cà phê sữa', 'Cà phê')).toBe(false);
    expect(appendQuickNote('Ăn sáng, Cà Phê', 'cà phê')).toEqual({
      next: 'Ăn sáng, Cà Phê',
      status: 'duplicate',
    });
  });

  it('enforces exact 255-character transaction note boundary', () => {
    const base249 = 'a'.repeat(249);
    // 249 + ", " (2) + 4 = 255 -> allowed
    expect(appendQuickNote(base249, 'bbbb', MAX_TRANSACTION_NOTE_LENGTH)).toEqual({
      next: `${base249}, bbbb`,
      status: 'added',
    });
    // 249 + ", " (2) + 5 = 256 -> too_long
    expect(appendQuickNote(base249, 'bbbbb', MAX_TRANSACTION_NOTE_LENGTH)).toEqual({
      next: base249,
      status: 'too_long',
    });
  });
});

describe('category quick notes schemas', () => {
  it('validates single quick note item length boundaries', () => {
    expect(quickNoteItemSchema.parse('  Cà phê  ')).toBe('Cà phê');
    expect(quickNoteItemSchema.parse('x'.repeat(MAX_QUICK_NOTE_LENGTH))).toHaveLength(
      MAX_QUICK_NOTE_LENGTH,
    );
    expect(() => quickNoteItemSchema.parse('   ')).toThrow();
    expect(() => quickNoteItemSchema.parse('x'.repeat(MAX_QUICK_NOTE_LENGTH + 1))).toThrow();
  });

  it('deduplicates quickNotesArraySchema and enforces max 20 unique items', () => {
    expect(quickNotesArraySchema.parse(['Ăn sáng', 'ăn sáng', 'Cà phê'])).toEqual([
      'Ăn sáng',
      'Cà phê',
    ]);
    const twenty = Array.from({ length: MAX_QUICK_NOTES_PER_CATEGORY }, (_, i) => `Ghi chú ${i + 1}`);
    expect(quickNotesArraySchema.parse(twenty)).toHaveLength(MAX_QUICK_NOTES_PER_CATEGORY);

    const twentyOne = [...twenty, 'Ghi chú 21'];
    expect(() => quickNotesArraySchema.parse(twentyOne)).toThrow();
  });

  it('allows optional quickNotes in createCategorySchema and updateCategorySchema', () => {
    const created = createCategorySchema.parse({
      name: 'Ăn uống',
      kind: 'expense',
      icon: 'utensils',
      color: '#ef4444',
      quickNotes: ['Ăn sáng', 'Cà phê'],
    });
    expect(created.quickNotes).toEqual(['Ăn sáng', 'Cà phê']);

    const updatedWithoutNotes = updateCategorySchema.parse({ name: 'Ăn uống 2' });
    expect(updatedWithoutNotes.quickNotes).toBeUndefined();
  });
});
