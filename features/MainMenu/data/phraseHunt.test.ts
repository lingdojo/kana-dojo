import { describe, expect, it } from 'vitest';
import { advancePhraseHunt, type HiddenPhrase } from './phraseHunt';

const phrases: HiddenPhrase[] = [
  { id: 'first', text: '一期一会' },
  { id: 'second', text: '十人十色' },
];

describe('advancePhraseHunt', () => {
  it('tracks a valid prefix and discovers a phrase in order', () => {
    const first = advancePhraseHunt('', '一', phrases);
    expect(first).toEqual({ progress: '一' });

    const second = advancePhraseHunt(first.progress, '期', phrases);
    expect(second.progress).toBe('一期');

    const third = advancePhraseHunt(second.progress, '一', phrases);
    const result = advancePhraseHunt(third.progress, '会', phrases);
    expect(result).toEqual({
      progress: '',
      discoveredPhrase: phrases[0],
    });
  });

  it('restarts at a new phrase start after an unrelated click', () => {
    expect(advancePhraseHunt('一期', '十', phrases)).toEqual({
      progress: '十',
    });
  });

  it('clears progress when a click cannot start a phrase', () => {
    expect(advancePhraseHunt('一期', '会', phrases)).toEqual({ progress: '' });
  });
});
