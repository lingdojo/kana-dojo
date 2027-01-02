import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import KanaRowCard from '@/features/Kana/components/KanaCards/KanaRowCard';
import { type KanaGroup } from '@/features/Kana/data/kana';

vi.mock('@/shared/hooks/generic/useAudio', () => ({
  useClick: () => ({ playClick: vi.fn() }),
}));

vi.mock('@/features/Progress', () => ({
  calculateKanaSetProgressAndStars: () => ({ progress: 0, stars: 0 }),
  useAutoLearningStore: (
    selector: (state: { activeSelections: { kana: boolean } }) => unknown,
  ) => selector({ activeSelections: { kana: false } }),
  useStatsStore: (
    selector: (state: {
      allTimeStats: { characterMastery: Record<string, { correct: number }> };
    }) => unknown,
  ) => selector({ allTimeStats: { characterMastery: {} } }),
}));

const kGroup: KanaGroup = {
  kana: ['か', 'き', 'く', 'け', 'こ'],
  romanji: ['ka', 'ki', 'ku', 'ke', 'ko'],
  groupName: 'h.b.k',
};

const sGroup: KanaGroup = {
  kana: ['さ', 'し', 'す', 'せ', 'そ'],
  romanji: ['sa', 'shi', 'su', 'se', 'so'],
  groupName: 'h.b.s',
};

const yGroup: KanaGroup = {
  kana: ['や', 'ゆ', 'よ'],
  romanji: ['ya', 'yu', 'yo'],
  groupName: 'h.b.y',
};

function findExactTextElements(root: HTMLElement, target: string): HTMLElement[] {
  const matches: HTMLElement[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  while (node) {
    const parent = node.parentElement;
    if (
      parent &&
      !parent.closest('button') &&
      node.textContent?.trim() === target
    ) {
      matches.push(parent);
    }
    node = walker.nextNode();
  }
  return matches;
}

function getAncestors(el: HTMLElement): HTMLElement[] {
  const ancestors: HTMLElement[] = [];
  let current: HTMLElement | null = el;
  while (current) {
    ancestors.push(current);
    current = current.parentElement;
  }
  return ancestors;
}

function getSmallestCommonAncestor(
  a: HTMLElement,
  b: HTMLElement,
): HTMLElement | null {
  const aAncestors = new Set(getAncestors(a));
  let current: HTMLElement | null = b;
  while (current) {
    if (aAncestors.has(current)) return current;
    current = current.parentElement;
  }
  return null;
}

function getClassTokens(el: HTMLElement): string[] {
  return (el.getAttribute('class') ?? '').split(/\s+/).filter(Boolean);
}

function hasClassToken(el: HTMLElement, token: string): boolean {
  return getClassTokens(el).includes(token);
}

function isGridContainer(el: HTMLElement): boolean {
  return (
    hasClassToken(el, 'grid') ||
    hasClassToken(el, 'inline-grid') ||
    el.style.display === 'grid' ||
    el.style.display === 'inline-grid'
  );
}

function isTableContainer(el: HTMLElement): boolean {
  return el.tagName === 'TABLE' || el.style.display === 'table';
}

function isLayoutTransparentWrapper(el: HTMLElement): boolean {
  return (
    hasClassToken(el, 'contents') ||
    el.style.display === 'contents' ||
    el.tagName === 'TR' ||
    el.tagName === 'TBODY' ||
    el.tagName === 'THEAD'
  );
}

function getDirectLayoutCell(
  el: HTMLElement,
  layoutRoot: HTMLElement,
): HTMLElement | null {
  let current: HTMLElement | null = el;
  let lastNonTransparent: HTMLElement | null = el;
  while (current && current !== layoutRoot) {
    if (!isLayoutTransparentWrapper(current)) {
      lastNonTransparent = current;
    }
    current = current.parentElement;
  }
  return current === layoutRoot ? lastNonTransparent : null;
}

function hasHorizontalCentering(el: HTMLElement): boolean {
  const tokens = getClassTokens(el);
  return tokens.some(
    t =>
      t === 'items-center' ||
      t === 'justify-items-center' ||
      t === 'place-items-center' ||
      t === 'text-center' ||
      t.endsWith(':items-center') ||
      t.endsWith(':justify-items-center') ||
      t.endsWith(':text-center'),
  );
}

function assertKanaRomajiAligned(container: HTMLElement, group: KanaGroup) {
  const kanaEls = group.kana.map(char => {
    const matches = findExactTextElements(container, char);
    expect(matches.length).toBeGreaterThan(0);
    return matches[0];
  });

  const romajiEls = group.romanji.map(romaji => {
    const matches = findExactTextElements(container, romaji);
    expect(matches.length).toBeGreaterThan(0);
    return matches[0];
  });

  for (let i = 0; i < group.kana.length; i++) {
    const kanaEl = kanaEls[i];
    const romajiEl = romajiEls[i];
    const lca = getSmallestCommonAncestor(kanaEl, romajiEl);
    expect(lca).not.toBeNull();
    if (!lca) continue;

    const containsOtherItem =
      kanaEls.some((other, j) => j !== i && lca.contains(other)) ||
      romajiEls.some((other, j) => j !== i && lca.contains(other));

    if (!containsOtherItem) {
      // Per-pair column container (e.g. flex-col items-center or ruby)
      const isRuby = lca.tagName === 'RUBY';
      const isCenteredColumn =
        hasHorizontalCentering(lca) ||
        hasHorizontalCentering(kanaEl) ||
        hasHorizontalCentering(romajiEl) ||
        getAncestors(lca).some(hasHorizontalCentering);
      expect(isRuby || isCenteredColumn).toBe(true);
    } else {
      // Shared grid/table layout: each kana and romaji item must occupy its own cell
      const isSharedMultiColLayout =
        isGridContainer(lca) || isTableContainer(lca);
      expect(isSharedMultiColLayout).toBe(true);

      const kanaCell = getDirectLayoutCell(kanaEl, lca);
      const romajiCell = getDirectLayoutCell(romajiEl, lca);
      expect(kanaCell).not.toBeNull();
      expect(romajiCell).not.toBeNull();

      if (kanaCell && romajiCell) {
        expect(
          kanaEls.some((other, j) => j !== i && kanaCell.contains(other)),
        ).toBe(false);
        expect(
          romajiEls.some((other, j) => j !== i && romajiCell.contains(other)),
        ).toBe(false);
      }

      if (isGridContainer(lca)) {
        const tokens = getClassTokens(lca);
        const hasMultiColGrid =
          tokens.some(t => t === 'grid-flow-col' || t.endsWith(':grid-flow-col')) ||
          Boolean(lca.style.gridTemplateColumns) ||
          tokens.some(
            t =>
              t.startsWith('grid-cols-') &&
              t !== 'grid-cols-1' &&
              t !== 'grid-cols-none',
          );
        expect(hasMultiColGrid).toBe(true);
      }
    }
  }

  // Separators (・) must not live inside an unaligned kana-only or romaji-only inline row
  const separators = findExactTextElements(container, '・');
  expect(separators.length).toBeGreaterThanOrEqual(group.kana.length - 1);

  for (const sep of separators) {
    let ancestor: HTMLElement | null = sep.parentElement;
    while (ancestor && ancestor !== container) {
      if (!isLayoutTransparentWrapper(ancestor)) {
        const containedKanaCount = kanaEls.filter(el =>
          ancestor!.contains(el),
        ).length;
        const containedRomajiCount = romajiEls.filter(el =>
          ancestor!.contains(el),
        ).length;

        const isUnalignedKanaOnlyRow =
          containedKanaCount >= 2 && containedRomajiCount === 0;
        const isUnalignedRomajiOnlyRow =
          containedRomajiCount >= 2 && containedKanaCount === 0;

        expect(isUnalignedKanaOnlyRow).toBe(false);
        expect(isUnalignedRomajiOnlyRow).toBe(false);
      }
      ancestor = ancestor.parentElement;
    }
  }
}

describe('KanaRowCard kana and romaji alignment', () => {
  it('aligns each romaji label and separator column directly beneath its corresponding kana character', () => {
    const { container } = render(
      <KanaRowCard kanaGroup={kGroup} globalIndex={1} />,
    );
    assertKanaRomajiAligned(container, kGroup);
  });

  it('keeps alignment for variable-width romaji readings (sa/shi/su/se/so)', () => {
    const { container } = render(
      <KanaRowCard kanaGroup={sGroup} globalIndex={2} />,
    );
    assertKanaRomajiAligned(container, sGroup);
  });

  it('keeps alignment for 3-kana rows (ya/yu/yo)', () => {
    const { container } = render(
      <KanaRowCard kanaGroup={yGroup} globalIndex={7} />,
    );
    assertKanaRomajiAligned(container, yGroup);
  });
});
