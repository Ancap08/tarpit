import { expect, it } from 'vitest';
import { boardPaint } from './boardPaint';

it('paints every displayed pose and retains the last of a synchronous burst per board', async () => {
  const first = boardPaint(), second = boardPaint();
  const drawn: number[] = [];
  first(() => drawn.push(1));
  first(() => drawn.push(2));
  second(() => drawn.push(3));
  await Promise.resolve();
  expect(drawn).toEqual([2, 3]);
  first(() => drawn.push(4));
  await Promise.resolve();
  expect(drawn).toEqual([2, 3, 4]);
});
