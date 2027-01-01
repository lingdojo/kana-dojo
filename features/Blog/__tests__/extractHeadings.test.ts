import { describe, it, expect } from 'vitest';
import { extractHeadings } from '../lib/extractHeadings';

describe('extractHeadings and fenced code blocks', () => {
  it('ignores heading-like lines inside a backtick fence', () => {
    const content = [
      '## Setup',
      '',
      '```bash',
      '## install dependencies',
      'npm install',
      '```',
      '',
      '### Next steps',
    ].join('\n');

    expect(extractHeadings(content)).toEqual([
      { id: 'setup', text: 'Setup', level: 2 },
      { id: 'next-steps', text: 'Next steps', level: 3 },
    ]);
  });

  it('ignores heading-like lines inside a tilde fence', () => {
    const content = ['~~~', '## not a heading', '~~~', '## Real'].join('\n');

    expect(extractHeadings(content).map(h => h.text)).toEqual(['Real']);
  });

  it('does not close a fence on a shorter or different marker', () => {
    const content = [
      '````md',
      '```',
      '## still code',
      '```',
      '~~~',
      '## also code',
      '````',
      '## After',
    ].join('\n');

    expect(extractHeadings(content).map(h => h.text)).toEqual(['After']);
  });

  it('still reads headings from content with Windows line endings', () => {
    expect(extractHeadings('## One\r\n\r\n### Two\r\n')).toEqual([
      { id: 'one', text: 'One', level: 2 },
      { id: 'two', text: 'Two', level: 3 },
    ]);
  });
});
