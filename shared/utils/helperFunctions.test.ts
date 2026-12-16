import { describe, expect, it } from 'vitest';
import {
  chunkArray,
  findHighestCounts,
  formatLevelsAsRanges,
} from '@/shared/utils/helperFunctions';

describe('formatLevelsAsRanges', () => {
  it('returns "None" when no sets are selected', () => {
    expect(formatLevelsAsRanges([])).toBe('None');
  });

  it('formats a single set as a single number', () => {
    expect(formatLevelsAsRanges(['Set 3'])).toBe('3');
  });

  it('collapses consecutive sets into one range', () => {
    expect(
      formatLevelsAsRanges(['Set 1', 'Set 2', 'Set 3', 'Set 4', 'Set 5']),
    ).toBe('1-5');
  });

  it('splits non-consecutive sets into separate ranges and singles', () => {
    expect(
      formatLevelsAsRanges([
        'Set 1',
        'Set 2',
        'Set 3',
        'Set 7',
        'Set 9',
        'Set 10',
      ]),
    ).toBe('1-3, 7, 9-10');
  });

  it('sorts sets numerically regardless of input order', () => {
    // Numeric (not string) sorting matters: "Set 10" must come after "Set 3".
    expect(formatLevelsAsRanges(['Set 10', 'Set 2', 'Set 1', 'Set 3'])).toBe(
      '1-3, 10',
    );
  });
});

describe('chunkArray', () => {
  it('splits an array into chunks of the given size', () => {
    expect(chunkArray([1, 2, 3, 4], 2)).toEqual([
      [1, 2],
      [3, 4],
    ]);
  });

  it('puts the remainder in a shorter final chunk', () => {
    expect(chunkArray([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });

  it('returns a single chunk when the size exceeds the array length', () => {
    expect(chunkArray([1, 2], 5)).toEqual([[1, 2]]);
  });

  it('returns an empty array for empty input', () => {
    expect(chunkArray([], 3)).toEqual([]);
  });

  it('does not mutate the input array', () => {
    const input = [1, 2, 3];
    chunkArray(input, 2);
    expect(input).toEqual([1, 2, 3]);
  });
});

describe('findHighestCounts', () => {
  it('returns empty results with the baseline value of 2 for empty data', () => {
    expect(findHighestCounts({})).toEqual({
      highestCorrectChars: [],
      highestCorrectCharsValue: 2,
      highestWrongChars: [],
      highestWrongCharsValue: 2,
    });
  });

  it('finds the characters with the most correct and most wrong answers', () => {
    const result = findHighestCounts({
      あ: { correct: 5, wrong: 1 },
      い: { correct: 3, wrong: 4 },
    });

    expect(result.highestCorrectChars).toEqual(['あ']);
    expect(result.highestCorrectCharsValue).toBe(5);
    expect(result.highestWrongChars).toEqual(['い']);
    expect(result.highestWrongCharsValue).toBe(4);
  });

  it('returns every character that ties for the highest count', () => {
    const result = findHighestCounts({
      あ: { correct: 6, wrong: 3 },
      い: { correct: 6, wrong: 3 },
      う: { correct: 2, wrong: 0 },
    });

    expect(result.highestCorrectChars).toEqual(['あ', 'い']);
    expect(result.highestCorrectCharsValue).toBe(6);
    expect(result.highestWrongChars).toEqual(['あ', 'い']);
    expect(result.highestWrongCharsValue).toBe(3);
  });

  it('ignores characters answered fewer than 2 times', () => {
    const result = findHighestCounts({
      あ: { correct: 1, wrong: 1 },
      い: { correct: 0, wrong: 0 },
    });

    expect(result.highestCorrectChars).toEqual([]);
    expect(result.highestWrongChars).toEqual([]);
  });
});
