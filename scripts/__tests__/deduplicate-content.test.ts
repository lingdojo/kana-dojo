import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  canonicalKey,
  dedupeArray,
  dedupeContentDir,
} from '../deduplicate-content.js';

const umbrella = {
  japanese: '雨が降りそうだから、傘を持って行こう。',
  romaji: 'Ame ga furisou dakara, kasa o motte ikou.',
  english: "It looks like rain, so let's bring an umbrella.",
  jlpt: 'N4',
};
const cafe = {
  japanese: '駅の近くに新しいカフェができました。',
  romaji: 'Eki no chikaku ni atarashii kafe ga dekimashita.',
  english: 'A new cafe opened near the station.',
  jlpt: 'N4',
};

describe('canonicalKey', () => {
  it('ignores object key order', () => {
    expect(canonicalKey({ a: 1, b: 2 })).toBe(canonicalKey({ b: 2, a: 1 }));
  });

  it('distinguishes different values and types', () => {
    expect(canonicalKey({ a: 1 })).not.toBe(canonicalKey({ a: 2 }));
    expect(canonicalKey('1')).not.toBe(canonicalKey(1));
    expect(canonicalKey([1, 2])).not.toBe(canonicalKey([2, 1]));
  });
});

describe('dedupeArray', () => {
  it('removes structurally equal objects (separate instances), keeping the first', () => {
    // JSON.parse produces separate instances, which `new Set()` never dedupes.
    const items = JSON.parse(JSON.stringify([umbrella, cafe, umbrella]));
    expect(new Set(items).size).toBe(3);
    expect(dedupeArray(items)).toEqual([umbrella, cafe]);
  });

  it('treats objects with the same fields in a different order as duplicates', () => {
    const reordered = {
      jlpt: umbrella.jlpt,
      english: umbrella.english,
      romaji: umbrella.romaji,
      japanese: umbrella.japanese,
    };
    expect(dedupeArray([umbrella, reordered])).toEqual([umbrella]);
  });

  it('keeps entries that differ in any field', () => {
    const variant = {
      ...umbrella,
      english: 'It might rain, so take an umbrella.',
    };
    expect(dedupeArray([umbrella, variant])).toEqual([umbrella, variant]);
  });

  it('still dedupes primitive arrays', () => {
    expect(dedupeArray(['a', 'b', 'a', 'c', 'b'])).toEqual(['a', 'b', 'c']);
  });

  it('does not mutate its input', () => {
    const items = [umbrella, { ...umbrella }];
    dedupeArray(items);
    expect(items).toHaveLength(2);
  });
});

describe('dedupeContentDir', () => {
  let dir: string;
  const silent = () => {};
  const read = (file: string) => fs.readFileSync(path.join(dir, file), 'utf8');
  const write = (file: string, text: string) =>
    fs.writeFileSync(path.join(dir, file), text, 'utf8');

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dedupe-content-'));
  });

  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('removes duplicate objects from content files and reports counts', () => {
    write(
      'sentences.json',
      JSON.stringify([umbrella, cafe, umbrella, cafe], null, 2),
    );

    const results = dedupeContentDir(dir, { log: silent });

    expect(results).toEqual([
      { file: 'sentences.json', status: 'deduped', before: 4, after: 2 },
    ]);
    expect(JSON.parse(read('sentences.json'))).toEqual([umbrella, cafe]);
  });

  it('is idempotent', () => {
    write('sentences.json', JSON.stringify([umbrella, umbrella]));
    dedupeContentDir(dir, { log: silent });
    const once = read('sentences.json');

    const results = dedupeContentDir(dir, { log: silent });

    expect(results[0].status).toBe('unchanged');
    expect(read('sentences.json')).toBe(once);
  });

  it('leaves files without duplicates byte-for-byte unchanged', () => {
    const original = '[{"japanese":"a"},\n {"japanese":"b"}]';
    write('clean.json', original);

    dedupeContentDir(dir, { log: silent });

    expect(read('clean.json')).toBe(original);
  });

  it('does not write anything when write is false', () => {
    const original = JSON.stringify([umbrella, umbrella]);
    write('sentences.json', original);

    const results = dedupeContentDir(dir, { write: false, log: silent });

    expect(results[0]).toMatchObject({
      status: 'deduped',
      before: 2,
      after: 1,
    });
    expect(read('sentences.json')).toBe(original);
  });

  it('skips test files, non-array JSON and non-JSON files', () => {
    write('test-data.json', JSON.stringify([umbrella, umbrella]));
    write('config.json', JSON.stringify({ a: 1 }));
    write('notes.txt', 'not json');

    const results = dedupeContentDir(dir, { log: silent });

    expect(results).toEqual([{ file: 'config.json', status: 'skipped' }]);
    expect(JSON.parse(read('test-data.json'))).toHaveLength(2);
  });
});
