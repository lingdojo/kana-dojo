/**
 * Returns the user's romaji when it was accepted as an alternative spelling
 * (e.g. Kunrei-shiki "siko" for しこ) instead of the standard Hepburn answer,
 * so the feedback can point out the standard spelling. The romaji comes back
 * as typed (only trimmed); case and spacing are ignored for the comparison
 * alone. Returns null when the input matches the standard answer or in
 * reverse mode (kana input).
 *
 * Only call this for answers already marked correct.
 */
export const getAcceptedAlternativeRomaji = (
  inputValue: string,
  targetChar: string,
  isReverse: boolean,
): string | null => {
  if (isReverse) return null;

  const normalize = (value: string) =>
    value.replace(/\s+/g, '').normalize('NFC').toLowerCase();

  const input = normalize(inputValue);
  if (!input || input === normalize(targetChar)) return null;

  return inputValue.trim();
};
