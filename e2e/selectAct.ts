import { expect, type Page } from '@playwright/test';
import { press } from './campaign';
import { onScreen } from './campaignScreens';

// A full save opens near the end of the road. Walk the visible tabs just as
// a player does, requiring each intermediate touch to reveal another tab.
export async function selectAct(page: Page, act: number, touch: boolean) {
  const visible = () => page.evaluate(() => Object.keys(window.__tarpit!.uiRects())
    .filter(key => key.startsWith('title:act:')).map(key => Number(key.split(':')[2])));
  let tabs = await visible();
  while (!tabs.includes(act)) {
    expect(tabs.length).toBeGreaterThan(0);
    const back = act < Math.min(...tabs);
    const edge = back ? Math.min(...tabs) : Math.max(...tabs);
    await press(page, `title:act:${edge}`, touch);
    await onScreen(page, 'levelMap');
    tabs = await visible();
    expect(tabs.some(tab => back ? tab < edge : tab > edge), `Act ${edge} must reveal more tabs`).toBe(true);
  }
  await press(page, `title:act:${act}`, touch);
  await onScreen(page, 'levelMap');
}
