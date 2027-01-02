export function removeVerbDuplicates(meanings: string[]): string[] {
  const set = new Set(meanings);
  return meanings.filter(m => {
    const match = m.match(/^to\s+(.+)/i);
    return !match || !set.has(match[1]);
  });
}

/**
 * Invisible format characters commonly introduced when copying text from web
 * pages, PDFs, or dictionaries (soft hyphen, zero-width space/joiners, word
 * joiner, BOM).
 */
const INVISIBLE_FORMAT_CHARS = /[\u00AD\u200B-\u200D\u2060\uFEFF]/g;

/**
 * Case/whitespace-insensitive baseline used for reverse (Japanese) answers
 * and as the starting point for meaning answers.
 */
export const normalizeAnswerValue = (value: string): string =>
  value
    .replace(INVISIBLE_FORMAT_CHARS, '')
    .replace(/\s+/g, ' ')
    .trim()
    .normalize('NFC')
    .toLowerCase();

/**
 * A lone English infinitive marker or article is optional. Compound prefixes
 * such as "to the" are preserved because removing both can change meaning
 * (for example, "to the point" is not equivalent to "point").
 */
const OPTIONAL_MEANING_PREFIX =
  /^(?:to(?!\s+(?:the|an|a)\s+)\s+|(?:the|an|a)\s+)/;

/**
 * Meanings in the data use the single ellipsis character ("well then…"),
 * but people type three dots (or more), so every ellipsis spelling is
 * folded to a canonical "..." before comparing.
 */
const ELLIPSIS_VARIANTS = /…|\.{2,}/g;

/**
 * Normalizes an English meaning answer so that optional articles/infinitives
 * and ellipsis spellings are treated as equivalent.
 */
export const normalizeMeaningAnswer = (value: string): string =>
  normalizeAnswerValue(value)
    .replace(ELLIPSIS_VARIANTS, '...')
    .replace(OPTIONAL_MEANING_PREFIX, '');
