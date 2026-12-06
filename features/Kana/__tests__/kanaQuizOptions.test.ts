import { describe, expect, it } from 'vitest';
import {
  buildKanaMcqOptions,
  deduplicateKanaItems,
  generateKanaTilesQuestion,
  getKanaTilesPromptCount,
  getUniqueKanaItems,
  selectKanaMcqQuestion,
  type KanaCharacterSelector,
  type ShuffleFn,
} from '@/features/Kana/lib/kanaQuizOptions';
import type { KanaCharacter } from '@/features/Kana/lib/flattenKanaGroup';

// Deterministic Mulberry32 PRNG for reproducible fuzz/property tests
const createSeededRng = (seed: number) => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const createSeededShuffle = (rng: () => number): ShuffleFn => {
  return <T>(items: readonly T[]): T[] => {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };
};

const createSeededSelector = (rng: () => number): KanaCharacterSelector => ({
  selectWeightedCharacter: (candidates, excludeChar) => {
    const pool =
      excludeChar && candidates.length > 1
        ? candidates.filter(c => c !== excludeChar)
        : candidates;
    return pool[Math.floor(rng() * pool.length)];
  },
  markCharacterSeen: () => {},
});

const countOccurrences = (values: readonly string[]): Map<string, number> => {
  const counts = new Map<string, number>();
  for (const v of values) {
    counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  return counts;
};

describe('kanaQuizOptions', () => {
  it('deduplicates overlapping groups by kana glyph and discards malformed items', () => {
    const items: KanaCharacter[] = [
      { kana: 'さ', romaji: 'sa', altRomanji: [], group: 'h.b.s' },
      { kana: 'さ', romaji: 'sa', altRomanji: [], group: 'challenge' },
      { kana: '', romaji: 'a', altRomanji: [], group: 'invalid' },
      { kana: 'き', romaji: '', altRomanji: [], group: 'invalid' },
      { kana: 'き', romaji: 'ki', altRomanji: [], group: 'h.b.k' },
    ];

    expect(deduplicateKanaItems(items)).toEqual([
      { kana: 'さ', romaji: 'sa', altRomanji: [], group: 'h.b.s' },
      { kana: 'き', romaji: 'ki', altRomanji: [], group: 'h.b.k' },
    ]);

    // Overlapping groups: h.b.s (index 2) and challenge.similar.sachiki (index 60) share 'さ'
    const unique = getUniqueKanaItems([2, 60]);
    expect(unique.map(i => i.kana)).toEqual([
      'さ',
      'し',
      'す',
      'せ',
      'そ',
      'ち',
      'き',
    ]);
  });

  it('counts unique prompts accurately in normal and reverse modes', () => {
    // やゆよ (7) + ヤユヨ (33): 6 kana, 3 unique romaji
    const items = getUniqueKanaItems([7, 33]);
    expect(getKanaTilesPromptCount(items, false)).toBe(6);
    expect(getKanaTilesPromptCount(items, true)).toBe(3);
  });

  it('handles boundary and empty pools gracefully', () => {
    const rng = createSeededRng(42);
    const selector = createSeededSelector(rng);
    const shuffleItems = createSeededShuffle(rng);

    expect(
      generateKanaTilesQuestion({
        items: [],
        isReverse: false,
        wordLength: 1,
        selector,
        shuffleItems,
      }),
    ).toEqual({ wordChars: [], answerChars: [], allTiles: new Map() });

    // Too few characters for requested wordLength
    const smallItems = getUniqueKanaItems([68]); // タ, テ (2 chars)
    expect(
      generateKanaTilesQuestion({
        items: smallItems,
        isReverse: false,
        wordLength: 3,
        selector,
        shuffleItems,
      }),
    ).toEqual({ wordChars: [], answerChars: [], allTiles: new Map() });

    expect(
      selectKanaMcqQuestion({
        items: [],
        isReverse: true,
        selector,
        shuffleItems,
      }),
    ).toBeNull();

    expect(
      buildKanaMcqOptions({
        question: null,
        items: smallItems,
        isReverse: false,
        optionCount: 4,
        shuffleItems,
      }),
    ).toEqual([]);
  });

  it('includes sufficient duplicate tiles when two distinct kana share the same romaji in normal TilesMode', () => {
    // Only 'あ' and 'ア' share romaji 'a'
    const items = getUniqueKanaItems([0, 26]).filter(i => i.romaji === 'a');
    const rng = createSeededRng(101);
    const question = generateKanaTilesQuestion({
      items,
      isReverse: false,
      wordLength: 2,
      selector: createSeededSelector(rng),
      shuffleItems: createSeededShuffle(rng),
    });

    expect(question.wordChars.sort()).toEqual(['あ', 'ア'].sort());
    expect(question.answerChars).toEqual(['a', 'a']);
    const tileValues = Array.from(question.allTiles.values());
    expect(tileValues.filter(v => v === 'a')).toHaveLength(2);
  });

  it('never drops required tiles or introduces conflicting distractors across 3,000 seeded TilesMode iterations', () => {
    const rng = createSeededRng(28102);
    const selector = createSeededSelector(rng);
    const shuffleItems = createSeededShuffle(rng);

    const groupPools = [
      [0, 1], // Hiragana only (あ + か)
      [26, 27], // Katakana only (ア + カ)
      [0, 26], // Mixed Hiragana + Katakana (あ + ア)
      [11, 12], // Hiragana dakuon with ji/zu collisions (ざ + だ)
      [11, 12, 37, 38], // Mixed 4-way ji/zu collisions
      [7], // Small 3-char group (やゆよ)
      [7, 33], // Small mixed 3-romaji group (やゆよ + ヤユヨ)
      [35, 53], // Katakana wo collision (ヲ + ウォ)
      [68], // 2-char challenge group (タテ)
    ];

    for (let iter = 0; iter < 3600; iter += 1) {
      const indices = groupPools[Math.floor(iter / 2) % groupPools.length];
      const items = getUniqueKanaItems(indices);
      const isReverse = iter % 2 === 1;
      const wordLength = (Math.floor(iter / (2 * groupPools.length)) % 3) + 1;

      const q = generateKanaTilesQuestion({
        items,
        isReverse,
        wordLength,
        selector,
        shuffleItems,
      });

      const promptCount = getKanaTilesPromptCount(items, isReverse);
      if (promptCount < wordLength) {
        expect(q.wordChars).toEqual([]);
        expect(q.answerChars).toEqual([]);
        expect(q.allTiles.size).toBe(0);
        continue;
      }

      // Exact length match
      expect(q.wordChars).toHaveLength(wordLength);
      expect(q.answerChars).toHaveLength(wordLength);

      // Every required answer tile (including multiplicity!) is present in allTiles
      const tileValues = Array.from(q.allTiles.values());
      const tileCounts = countOccurrences(tileValues);
      const requiredCounts = countOccurrences(q.answerChars);
      for (const [label, needed] of requiredCounts.entries()) {
        expect(tileCounts.get(label) ?? 0).toBeGreaterThanOrEqual(needed);
      }

      // In reverse mode, all tiles must map to distinct romaji (no trap twins)
      if (isReverse) {
        const romajiByKana = new Map(items.map(i => [i.kana, i.romaji]));
        const tileRomaji = tileValues.map(k => romajiByKana.get(k));
        expect(new Set(tileRomaji).size).toBe(tileValues.length);
      }
    }
  });

  it('guarantees exact answer presence and uniqueness across 3,000 seeded MCQ iterations', () => {
    const rng = createSeededRng(998877);
    const selector = createSeededSelector(rng);
    const shuffleItems = createSeededShuffle(rng);

    const groupPools = [
      [0, 1], // Hiragana only
      [26, 27], // Katakana only
      [0, 26], // Mixed Hiragana + Katakana
      [11, 12, 37, 38], // 4-way ji/zu collisions across scripts
      [7], // Small 3-char group
      [7, 33], // Small mixed 3-romaji group
      [35, 53], // Katakana wo collisions
      [68], // 2-char challenge group
    ];

    const selectedBothScripts = new Set<string>();

    for (let iter = 0; iter < 3600; iter += 1) {
      const indices = groupPools[Math.floor(iter / 2) % groupPools.length];
      const items = getUniqueKanaItems(indices);
      const isReverse = iter % 2 === 1;
      const optionCount = 3 + (Math.floor(iter / (2 * groupPools.length)) % 4); // 3..6 options

      const question = selectKanaMcqQuestion({
        items,
        isReverse,
        selector,
        shuffleItems,
      });
      expect(question).not.toBeNull();
      if (!question) continue;

      if (
        indices.length === 2 &&
        indices[0] === 0 &&
        indices[1] === 26 &&
        isReverse
      ) {
        selectedBothScripts.add(question.kana);
      }

      const options = buildKanaMcqOptions({
        question,
        items,
        isReverse,
        optionCount,
        shuffleItems,
      });

      const expectedAnswer = isReverse ? question.kana : question.romaji;
      expect(options).toContain(expectedAnswer);
      expect(new Set(options).size).toBe(options.length);
      expect(options.length).toBeLessThanOrEqual(optionCount);
      expect(options.every(Boolean)).toBe(true);

      // No ambiguous twin kana with same romaji in reverse mode
      if (isReverse) {
        const romajiByKana = new Map(items.map(i => [i.kana, i.romaji]));
        const matchingRomaji = options.filter(
          k => romajiByKana.get(k) === question.romaji,
        );
        expect(matchingRomaji).toEqual([question.kana]);
      }
    }

    // Verify reverse mode does not overwrite Hiragana with Katakana when both are selected
    expect(selectedBothScripts.has('あ')).toBe(true);
    expect(selectedBothScripts.has('ア')).toBe(true);
  });
});
