export interface FuriganaSegment {
  text: string;
  /** Reading for this segment. Only set on kanji segments. */
  reading?: string;
}

// Kanji, plus marks that are read like kanji: 々 (repeat), 〆, and the
// small ヵ/ヶ used as counters (一ヶ月 → いっかげつ).
const KANJI_CHAR = '[\\u3400-\\u4DBF\\u4E00-\\u9FFF\\uF900-\\uFAFF々〆ヵヶ]';
const KANJI_RUN = new RegExp(`${KANJI_CHAR}+`, 'g');
const HAS_KANJI = new RegExp(KANJI_CHAR);

const toHiragana = (value: string): string =>
  value.replace(/[\u30A1-\u30F6]/g, char =>
    String.fromCharCode(char.charCodeAt(0) - 0x60),
  );

const escapeRegExp = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Splits a word into kanji and kana parts so furigana can be shown above the
 * kanji only, the way it is printed in Japanese textbooks:
 *
 *   splitFurigana('青い', 'あおい')
 *   → [{ text: '青', reading: 'あお' }, { text: 'い' }]
 *
 *   splitFurigana('食べ物', 'たべもの')
 *   → [{ text: '食', reading: 'た' }, { text: 'べ' },
 *      { text: '物', reading: 'もの' }]
 *
 * Returns null when splitting is not needed or not possible: the word has no
 * kana (足, 今日), no kanji, or its kana does not line up with the reading.
 * Callers should then show the whole reading above the whole word.
 */
export const splitFurigana = (
  text: string,
  reading: string,
): FuriganaSegment[] | null => {
  if (!text || !reading || !HAS_KANJI.test(text)) return null;

  const segments: FuriganaSegment[] = [];
  let lastIndex = 0;
  for (const match of text.matchAll(KANJI_RUN)) {
    const index = match.index ?? 0;
    if (index > lastIndex) {
      segments.push({ text: text.slice(lastIndex, index) });
    }
    segments.push({ text: match[0], reading: '' });
    lastIndex = index + match[0].length;
  }
  if (lastIndex < text.length) {
    segments.push({ text: text.slice(lastIndex) });
  }

  // Only kanji: nothing to split, the whole reading belongs to the word.
  if (segments.length === 1) return null;

  // Kana parts must appear in the reading as-is; each kanji part takes the
  // kana in between. Katakana is compared as hiragana.
  const pattern = segments
    .map(segment =>
      segment.reading === undefined
        ? escapeRegExp(toHiragana(segment.text))
        : '(.+?)',
    )
    .join('');
  const match = new RegExp(`^${pattern}$`).exec(toHiragana(reading));
  if (!match) return null;

  // Walk the original reading (toHiragana keeps the length), so katakana
  // readings keep their katakana.
  let group = 1;
  let position = 0;
  return segments.map(segment => {
    if (segment.reading === undefined) {
      position += segment.text.length;
      return segment;
    }
    const length = match[group++].length;
    const part = reading.slice(position, position + length);
    position += length;
    return { text: segment.text, reading: part };
  });
};
