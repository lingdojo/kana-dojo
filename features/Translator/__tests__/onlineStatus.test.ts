import { describe, it, expect, vi, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { isOnline } from '../services/translationAPI';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

describe('isOnline', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('assumes online when navigator.onLine is unavailable (Node 21+ SSR)', () => {
    // Node.js 21+ defines a global navigator without onLine.
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(
      undefined as unknown as boolean,
    );

    expect(isOnline()).toBe(true);
  });

  it('reflects navigator.onLine in the browser', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);

    expect(isOnline()).toBe(false);
  });
});

describe('useOnlineStatus', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns the current navigator.onLine value', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);

    const { result } = renderHook(() => useOnlineStatus());

    expect(result.current).toBe(true);
  });

  it('updates when the browser goes offline and back online', () => {
    const onLineSpy = vi
      .spyOn(navigator, 'onLine', 'get')
      .mockReturnValue(true);
    const { result } = renderHook(() => useOnlineStatus());

    expect(result.current).toBe(true);

    act(() => {
      onLineSpy.mockReturnValue(false);
      window.dispatchEvent(new Event('offline'));
    });

    expect(result.current).toBe(false);

    act(() => {
      onLineSpy.mockReturnValue(true);
      window.dispatchEvent(new Event('online'));
    });

    expect(result.current).toBe(true);
  });
});
