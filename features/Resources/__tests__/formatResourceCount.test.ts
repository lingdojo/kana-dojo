import { describe, it, expect } from 'vitest';
import { formatResourceCount } from '../lib/formatResourceCount';

describe('formatResourceCount', () => {
  it('uses the singular for exactly one resource', () => {
    expect(formatResourceCount(1)).toBe('1 resource');
  });

  it('uses the plural for zero and for more than one', () => {
    expect(formatResourceCount(0)).toBe('0 resources');
    expect(formatResourceCount(2)).toBe('2 resources');
    expect(formatResourceCount(120)).toBe('120 resources');
  });
});
