import { toHiragana } from 'wanakana';

/**
 * Normalizes a kana string to NFC Hiragana for script-insensitive comparison.
 */
export const normalizeKanaForComparison = (value: string): string =>
  toHiragana(value.trim().normalize('NFC'));

export interface KanaTilesSlotMatchOptions {
  placedTile: string;
  expectedAnswer: string;
  expectedPrompt?: string;
  isReverse: boolean;
  kanaToRomaji?: Readonly<Record<string, string>>;
}

/**
 * Checks whether a single placed tile satisfies the expected answer at its slot.
 *
 * In normal mode, tiles are romaji strings and are matched case-insensitively.
 * In reverse mode, tiles are kana characters and any selected kana sharing the
 * target romaji (or normalizing to the same Hiragana) is accepted.
 */
export const isKanaTilesSlotMatch = ({
  placedTile,
  expectedAnswer,
  expectedPrompt,
  isReverse,
  kanaToRomaji,
}: KanaTilesSlotMatchOptions): boolean => {
  const normalizedPlaced = placedTile.trim();
  const normalizedExpected = expectedAnswer.trim();

  if (!normalizedPlaced || !normalizedExpected) {
    return false;
  }

  if (!isReverse) {
    return normalizedPlaced.toLowerCase() === normalizedExpected.toLowerCase();
  }

  if (normalizedPlaced === normalizedExpected) {
    return true;
  }

  const placedRomaji = kanaToRomaji?.[normalizedPlaced]?.toLowerCase();
  const targetRomaji = (
    expectedPrompt ?? kanaToRomaji?.[normalizedExpected]
  )?.toLowerCase();

  if (placedRomaji && targetRomaji) {
    return placedRomaji === targetRomaji;
  }

  return (
    normalizeKanaForComparison(normalizedPlaced) ===
    normalizeKanaForComparison(normalizedExpected)
  );
};

export interface KanaTilesAnswerCorrectOptions {
  placedTiles: readonly string[];
  answerChars: readonly string[];
  wordChars: readonly string[];
  isReverse: boolean;
  kanaToRomaji?: Readonly<Record<string, string>>;
}

/**
 * Validates the complete sequence of placed tiles in Kana Tiles / Pick mode.
 */
export const isKanaTilesAnswerCorrect = ({
  placedTiles,
  answerChars,
  wordChars,
  isReverse,
  kanaToRomaji,
}: KanaTilesAnswerCorrectOptions): boolean => {
  if (placedTiles.length !== answerChars.length || answerChars.length === 0) {
    return false;
  }

  return placedTiles.every((placedTile, index) =>
    isKanaTilesSlotMatch({
      placedTile,
      expectedAnswer: answerChars[index] ?? '',
      expectedPrompt: wordChars[index],
      isReverse,
      kanaToRomaji,
    }),
  );
};

export interface GetKanaTilesDistractorsOptions {
  candidates: readonly string[];
  answerChars: readonly string[];
  wordChars: readonly string[];
  isReverse: boolean;
  count: number;
  kanaToRomaji?: Readonly<Record<string, string>>;
}

/**
 * Selects up to `count` unambiguous distractor tiles while preserving candidate
 * order. In reverse mode, kana that share the same romaji or Hiragana reading
 * as any answer slot (or previously picked distractor) are excluded.
 */
export const getKanaTilesDistractors = ({
  candidates,
  answerChars,
  wordChars,
  isReverse,
  count,
  kanaToRomaji = {},
}: GetKanaTilesDistractorsOptions): string[] => {
  if (count <= 0) return [];

  const seenOptions = new Set(answerChars);
  const seenRomaji = new Set(
    isReverse ? wordChars.map(char => char.toLowerCase()) : [],
  );
  const seenNormalizedKana = new Set(
    isReverse ? answerChars.map(normalizeKanaForComparison) : [],
  );

  const distractors: string[] = [];

  for (const candidate of candidates) {
    if (distractors.length >= count) break;
    if (seenOptions.has(candidate)) continue;

    if (isReverse) {
      const candidateRomaji = kanaToRomaji[candidate]?.toLowerCase();
      const normalizedCandidate = normalizeKanaForComparison(candidate);

      if (
        (candidateRomaji && seenRomaji.has(candidateRomaji)) ||
        seenNormalizedKana.has(normalizedCandidate)
      ) {
        continue;
      }

      if (candidateRomaji) {
        seenRomaji.add(candidateRomaji);
      }
      seenNormalizedKana.add(normalizedCandidate);
    }

    seenOptions.add(candidate);
    distractors.push(candidate);
  }

  return distractors;
};
