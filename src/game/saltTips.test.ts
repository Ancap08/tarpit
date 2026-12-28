import { expect, it, vi } from 'vitest';
import { tipsFor } from './seenTips';

it('remembers the first sluice tutorial without overwriting another chapter', () => {
  const values = new Map([['tarpit.seenTips', '[1]'], ['tarpit.seenHarvestTips', '[125]']]);
  vi.stubGlobal('window', { localStorage: {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  } });
  try {
    tipsFor(126).mark(126);
    expect(values.get('tarpit.seenSaltTips')).toEqual('[126]');
    expect(tipsFor(126).has(126)).toBe(true);
    expect(tipsFor(127).has(127)).toBe(false);
    expect(tipsFor(125).has(125)).toBe(true);
    expect(values.get('tarpit.seenTips')).toEqual('[1]');
  } finally {
    vi.unstubAllGlobals();
  }
});
