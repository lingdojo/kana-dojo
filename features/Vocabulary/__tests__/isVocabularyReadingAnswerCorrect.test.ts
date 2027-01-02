import { describe, expect, it } from 'vitest';
import { isVocabularyReadingAnswerCorrect } from '@/features/Vocabulary/lib/isVocabularyReadingAnswerCorrect';

describe('isVocabularyReadingAnswerCorrect', () => {
  it.each(['たべる', 'タベル', 'taberu', 'TABERU', 'Taberu'])(
    'accepts %s for たべる',
    answer => {
      expect(isVocabularyReadingAnswerCorrect('たべる', answer)).toBe(true);
    },
  );

  it('accepts copied readings with invisible characters, whitespace, or NFD kana', () => {
    expect(
      isVocabularyReadingAnswerCorrect('たべる', '\uFEFF たべ\u200Bる \u00A0'),
    ).toBe(true);
    expect(isVocabularyReadingAnswerCorrect('たべる', 'たへ\u3099る')).toBe(
      true,
    );
    expect(
      isVocabularyReadingAnswerCorrect('あめりか', '  AMERIKA\u2060'),
    ).toBe(true);
  });

  it('rejects empty, whitespace-only, invisible-only, and wrong answers', () => {
    expect(isVocabularyReadingAnswerCorrect('たべる', '')).toBe(false);
    expect(isVocabularyReadingAnswerCorrect('たべる', '   ')).toBe(false);
    expect(isVocabularyReadingAnswerCorrect('たべる', '\u200B\uFEFF')).toBe(
      false,
    );
    expect(isVocabularyReadingAnswerCorrect('たべる', 'のむ')).toBe(false);
    expect(isVocabularyReadingAnswerCorrect('', 'たべる')).toBe(false);
  });
});
