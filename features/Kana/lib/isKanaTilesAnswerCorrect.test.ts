import { describe, expect, it } from 'vitest';
import {
  getKanaTilesDistractors,
  isKanaTilesAnswerCorrect,
  isKanaTilesSlotMatch,
  normalizeKanaForComparison,
} from '@/features/Kana/lib/isKanaTilesAnswerCorrect';
import { kana } from '@/features/Kana/data/kana';

const buildKanaToRomajiMap = (): Record<string, string> => {
  const map: Record<string, string> = {};
  for (const group of kana) {
    group.kana.forEach((char, idx) => {
      map[char] = group.romanji[idx];
    });
  }
  return map;
};

const kanaToRomaji = buildKanaToRomajiMap();

describe('normalizeKanaForComparison', () => {
  it('normalizes Katakana to Hiragana and NFC form', () => {
    expect(normalizeKanaForComparison('リ')).toBe('り');
    expect(normalizeKanaForComparison('リュ')).toBe('りゅ');
    expect(normalizeKanaForComparison('カ\u3099')).toBe('が');
  });
});

describe('isKanaTilesSlotMatch', () => {
  it('accepts equivalent Hiragana and Katakana in reverse mode', () => {
    expect(
      isKanaTilesSlotMatch({
        placedTile: 'リ',
        expectedAnswer: 'り',
        expectedPrompt: 'ri',
        isReverse: true,
        kanaToRomaji,
      }),
    ).toBe(true);

    expect(
      isKanaTilesSlotMatch({
        placedTile: 'り',
        expectedAnswer: 'リ',
        expectedPrompt: 'ri',
        isReverse: true,
        kanaToRomaji,
      }),
    ).toBe(true);
  });

  it('accepts equivalent romaji kana representations in reverse mode (ji, zu, wo)', () => {
    expect(
      isKanaTilesSlotMatch({
        placedTile: 'ぢ',
        expectedAnswer: 'じ',
        expectedPrompt: 'ji',
        isReverse: true,
        kanaToRomaji,
      }),
    ).toBe(true);

    expect(
      isKanaTilesSlotMatch({
        placedTile: 'ヂ',
        expectedAnswer: 'じ',
        expectedPrompt: 'ji',
        isReverse: true,
        kanaToRomaji,
      }),
    ).toBe(true);

    expect(
      isKanaTilesSlotMatch({
        placedTile: 'づ',
        expectedAnswer: 'ズ',
        expectedPrompt: 'zu',
        isReverse: true,
        kanaToRomaji,
      }),
    ).toBe(true);

    expect(
      isKanaTilesSlotMatch({
        placedTile: 'ウォ',
        expectedAnswer: 'を',
        expectedPrompt: 'wo',
        isReverse: true,
        kanaToRomaji,
      }),
    ).toBe(true);
  });

  it('distinguishes si (スィ) from shi (し/シ)', () => {
    expect(
      isKanaTilesSlotMatch({
        placedTile: 'シ',
        expectedAnswer: 'スィ',
        expectedPrompt: 'si',
        isReverse: true,
        kanaToRomaji,
      }),
    ).toBe(false);
  });

  it('falls back to Hiragana normalization when kanaToRomaji omits a character', () => {
    expect(
      isKanaTilesSlotMatch({
        placedTile: 'リ',
        expectedAnswer: 'り',
        isReverse: true,
      }),
    ).toBe(true);
  });

  it('matches romaji case-insensitively in normal mode', () => {
    expect(
      isKanaTilesSlotMatch({
        placedTile: 'RI',
        expectedAnswer: 'ri',
        expectedPrompt: 'り',
        isReverse: false,
        kanaToRomaji,
      }),
    ).toBe(true);

    expect(
      isKanaTilesSlotMatch({
        placedTile: 'to',
        expectedAnswer: 'ri',
        expectedPrompt: 'り',
        isReverse: false,
        kanaToRomaji,
      }),
    ).toBe(false);
  });
});

describe('isKanaTilesAnswerCorrect', () => {
  it('accepts るリュリ when expected answer is るリュり for RuRyuRi (issue #28638)', () => {
    expect(
      isKanaTilesAnswerCorrect({
        placedTiles: ['る', 'リュ', 'リ'],
        answerChars: ['る', 'リュ', 'り'],
        wordChars: ['ru', 'ryu', 'ri'],
        isReverse: true,
        kanaToRomaji,
      }),
    ).toBe(true);
  });

  it('rejects incorrect answers in mixed mode', () => {
    expect(
      isKanaTilesAnswerCorrect({
        placedTiles: ['る', 'リュ', 'と'],
        answerChars: ['る', 'リュ', 'り'],
        wordChars: ['ru', 'ryu', 'ri'],
        isReverse: true,
        kanaToRomaji,
      }),
    ).toBe(false);
  });

  it('rejects answers with wrong tile order or incomplete length', () => {
    expect(
      isKanaTilesAnswerCorrect({
        placedTiles: ['リ', 'リュ', 'る'],
        answerChars: ['る', 'リュ', 'り'],
        wordChars: ['ru', 'ryu', 'ri'],
        isReverse: true,
        kanaToRomaji,
      }),
    ).toBe(false);

    expect(
      isKanaTilesAnswerCorrect({
        placedTiles: ['る', 'リュ'],
        answerChars: ['る', 'リュ', 'り'],
        wordChars: ['ru', 'ryu', 'ri'],
        isReverse: true,
        kanaToRomaji,
      }),
    ).toBe(false);
  });

  it('validates normal mode (kana prompt -> romaji tiles)', () => {
    expect(
      isKanaTilesAnswerCorrect({
        placedTiles: ['ru', 'ryu', 'ri'],
        answerChars: ['ru', 'ryu', 'ri'],
        wordChars: ['る', 'リュ', 'り'],
        isReverse: false,
        kanaToRomaji,
      }),
    ).toBe(true);

    expect(
      isKanaTilesAnswerCorrect({
        placedTiles: ['ru', 'ryu', 'to'],
        answerChars: ['ru', 'ryu', 'ri'],
        wordChars: ['る', 'リュ', 'り'],
        isReverse: false,
        kanaToRomaji,
      }),
    ).toBe(false);
  });
});

describe('getKanaTilesDistractors', () => {
  it('excludes equivalent Hiragana/Katakana and same-romaji kana in reverse mode', () => {
    const distractors = getKanaTilesDistractors({
      candidates: ['リ', 'ル', 'りゅ', 'と', 'ト', 'ぢ', 'ら'],
      answerChars: ['る', 'リュ', 'り'],
      wordChars: ['ru', 'ryu', 'ri'],
      isReverse: true,
      count: 2,
      kanaToRomaji,
    });

    expect(distractors).toEqual(['と', 'ぢ']);
  });

  it('excludes all equivalent ji kana when ji is in the prompt', () => {
    const distractors = getKanaTilesDistractors({
      candidates: ['ぢ', 'ジ', 'ヂ', 'か', 'カ', 'き'],
      answerChars: ['じ'],
      wordChars: ['ji'],
      isReverse: true,
      count: 2,
      kanaToRomaji,
    });

    expect(distractors).toEqual(['か', 'き']);
  });

  it('deduplicates romaji distractors in normal mode', () => {
    const distractors = getKanaTilesDistractors({
      candidates: ['ru', 'ri', 'to', 'to', 'ka', 'ki'],
      answerChars: ['ru', 'ryu', 'ri'],
      wordChars: ['る', 'リュ', 'り'],
      isReverse: false,
      count: 2,
      kanaToRomaji,
    });

    expect(distractors).toEqual(['to', 'ka']);
  });
});
