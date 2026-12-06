export interface HiddenPhrase {
  id: 'ichigoIchie' | 'juuninToiro' | 'nisshinGeppo';
  text: string;
}

export interface PhraseHuntStep {
  progress: string;
  discoveredPhrase?: HiddenPhrase;
}

export const HIDDEN_PHRASES: HiddenPhrase[] = [
  { id: 'ichigoIchie', text: '一期一会' },
  { id: 'juuninToiro', text: '十人十色' },
  { id: 'nisshinGeppo', text: '日進月歩' },
];

export const MAX_HIDDEN_PHRASE_LENGTH = Math.max(
  ...HIDDEN_PHRASES.map(phrase => phrase.text.length),
);

/** Advances the ordered character sequence and restarts when a click breaks it. */
export const advancePhraseHunt = (
  progress: string,
  char: string,
  phrases: HiddenPhrase[] = HIDDEN_PHRASES,
): PhraseHuntStep => {
  const nextProgress = progress + char;
  const matchingPhrase = phrases.find(phrase => phrase.text === nextProgress);

  if (matchingPhrase) {
    return { progress: '', discoveredPhrase: matchingPhrase };
  }

  if (phrases.some(phrase => phrase.text.startsWith(nextProgress))) {
    return { progress: nextProgress };
  }

  return {
    progress: phrases.some(phrase => phrase.text.startsWith(char)) ? char : '',
  };
};
