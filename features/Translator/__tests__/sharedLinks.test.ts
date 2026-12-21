import { afterEach, describe, expect, it } from 'vitest';
import useTranslatorStore from '../store/useTranslatorStore';

describe('translator shared links', () => {
  afterEach(() => {
    useTranslatorStore.setState(useTranslatorStore.getInitialState(), true);
  });

  it.each(['text', 'q'] as const)('preserves percent signs in %s', key => {
    for (const value of ['50%', '%20', '100% 日本語', '%E3%81%82']) {
      const query = new URLSearchParams({ [key]: value }).toString();
      const params = new URLSearchParams(query);
      const { initFromUrlParams } = useTranslatorStore.getState();

      const text = params.get(key) ?? undefined;
      expect(initFromUrlParams({ [key]: text })).toBe(true);
      expect(useTranslatorStore.getState().sourceText).toBe(value);
    }
  });
});
