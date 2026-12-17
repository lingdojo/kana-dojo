import localforage from 'localforage';
import type { TranslationEntry } from '../types';

const STORAGE_KEY = 'kanadojo-translation-history';

// Configure localforage instance for translation history
const historyStore = localforage.createInstance({
  name: 'kanadojo',
  storeName: 'translation_history',
});

// Localforage stores the history as one array, so keep this tab's writes in
// call order to prevent overlapping read-modify-write operations.
let pendingMutation: Promise<void> = Promise.resolve();

function enqueueMutation<T>(operation: () => Promise<T>): Promise<T> {
  const result = pendingMutation.then(operation);
  // A failed write must not stop later operations; its own caller still sees
  // the rejection from result.
  pendingMutation = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

async function readHistory(): Promise<TranslationEntry[]> {
  const history = await historyStore.getItem<TranslationEntry[]>(STORAGE_KEY);
  return (history ?? []).sort((a, b) => b.timestamp - a.timestamp);
}

/**
 * Load all translation history entries from localforage
 * @returns Promise resolving to array of TranslationEntry, sorted by timestamp descending
 */
export async function loadHistory(): Promise<TranslationEntry[]> {
  try {
    return await readHistory();
  } catch (error) {
    console.error('Failed to load translation history:', error);
    return [];
  }
}

/**
 * Save a new translation entry to history
 * @param entry The translation entry to save
 * @returns Promise resolving to the updated history array
 */
export async function saveEntry(
  entry: TranslationEntry,
): Promise<TranslationEntry[]> {
  try {
    return await enqueueMutation(async () => {
      const history = await readHistory();
      const updatedHistory = [entry, ...history];
      await historyStore.setItem(STORAGE_KEY, updatedHistory);
      return updatedHistory;
    });
  } catch (error) {
    console.error('Failed to save translation entry:', error);
    throw error;
  }
}

/**
 * Delete a specific translation entry from history by ID
 * @param id The ID of the entry to delete
 * @returns Promise resolving to the updated history array
 */
export async function deleteEntry(id: string): Promise<TranslationEntry[]> {
  try {
    return await enqueueMutation(async () => {
      const history = await readHistory();
      const updatedHistory = history.filter(entry => entry.id !== id);
      await historyStore.setItem(STORAGE_KEY, updatedHistory);
      return updatedHistory;
    });
  } catch (error) {
    console.error('Failed to delete translation entry:', error);
    throw error;
  }
}

/**
 * Clear all translation history
 * @returns Promise resolving when history is cleared
 */
export async function clearAll(): Promise<void> {
  try {
    await enqueueMutation(() => historyStore.setItem(STORAGE_KEY, []));
  } catch (error) {
    console.error('Failed to clear translation history:', error);
    throw error;
  }
}
