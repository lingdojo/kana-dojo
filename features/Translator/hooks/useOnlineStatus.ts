'use client';

import { useSyncExternalStore } from 'react';

function subscribe(callback: () => void): () => void {
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);

  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
}

function getSnapshot(): boolean {
  // Node.js 21+ defines a global navigator without onLine; treat it as online.
  return typeof navigator.onLine === 'boolean' ? navigator.onLine : true;
}

// The server cannot know the browser's connectivity. Assume online so the
// server HTML matches the first client render; the real value is read after
// hydration.
function getServerSnapshot(): boolean {
  return true;
}

/**
 * Tracks the browser's online status in a hydration-safe way.
 * Server rendering and the first client render always report online.
 */
export function useOnlineStatus(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
