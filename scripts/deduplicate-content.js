import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const defaultContentDir = path.join(__dirname, '..', 'community', 'content');

/**
 * Builds a key that is equal for structurally equal JSON values, regardless
 * of object key order. `new Set()` compares objects by reference, so it can
 * only dedupe primitives; this key lets us dedupe objects too.
 */
export function canonicalKey(value) {
  if (Array.isArray(value)) {
    return `[${value.map(canonicalKey).join(',')}]`;
  }
  if (value !== null && typeof value === 'object') {
    const entries = Object.keys(value)
      .sort()
      .map(key => `${JSON.stringify(key)}:${canonicalKey(value[key])}`);
    return `{${entries.join(',')}}`;
  }
  return JSON.stringify(value);
}

/** Returns a copy of `items` with duplicates removed, keeping first occurrences. */
export function dedupeArray(items) {
  const seen = new Set();
  return items.filter(item => {
    const key = canonicalKey(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Removes duplicate entries from every top-level JSON array in `contentDir`.
 * Files whose name contains "test" and files that are not arrays are skipped.
 * Returns one result per file: { file, status, before?, after?, error? }.
 */
export function dedupeContentDir(
  contentDir = defaultContentDir,
  { write = true, log = console.log } = {},
) {
  const files = fs
    .readdirSync(contentDir)
    .filter(f => f.endsWith('.json') && !f.includes('test'));

  return files.map(file => {
    const filePath = path.join(contentDir, file);

    let data;
    try {
      data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } catch (e) {
      console.error(`${file}: error - ${e.message}`);
      return { file, status: 'error', error: e.message };
    }

    if (!Array.isArray(data)) {
      log(`${file}: skipped (not an array)`);
      return { file, status: 'skipped' };
    }

    const unique = dedupeArray(data);
    const removed = data.length - unique.length;

    if (removed === 0) {
      log(`${file}: no duplicates found`);
      return {
        file,
        status: 'unchanged',
        before: data.length,
        after: data.length,
      };
    }

    if (write) {
      fs.writeFileSync(
        filePath,
        JSON.stringify(unique, null, 2) + '\n',
        'utf8',
      );
    }
    log(
      `${file}: removed ${removed} duplicate(s) (${data.length} → ${unique.length})`,
    );
    return {
      file,
      status: 'deduped',
      before: data.length,
      after: unique.length,
    };
  });
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  const results = dedupeContentDir();
  const totalRemoved = results
    .filter(r => r.status === 'deduped')
    .reduce((sum, r) => sum + (r.before - r.after), 0);
  console.log(`\nTotal duplicates removed: ${totalRemoved}`);
}
