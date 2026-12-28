import { test } from '@playwright/test';
import { checkAccess, checkCitadelHandoff, playJoinedChapter, playRoad } from './road';

test('the Citadel result leads to thirty consecutive wins on desktop', ({ page }) => playRoad(page, false));
test('locks, owner bests, settings, pause, replay, resume and direct links on desktop', ({ page }) => checkAccess(page, false));
test('the live 3D Citadel owner run requests siege sound and opens level 36 on desktop', ({ page }) => checkCitadelHandoff(page, false));

// The chapters joined after the wood (docs/SCOPE-v5.md, "Joining the chapters to the road"): [act, first level, the level after its last].
const JOINED: readonly (readonly [number, number, number | null])[] = [[9, 76, 86], [10, 86, 96], [11, 96, 106], [12, 106, 116], [13, 116, 126], [14, 126, 136], [15, 136, 146], [16, 146, 156], [17, 156, 166], [18, 166, 176], [19, 176, 186], [20, 186, 196], [21, 196, 206], [22, 206, null]];
for (const [act, first, after] of JOINED) {
  test(`Next leads into level ${first}, which is won, and its chapter's last level is won on desktop`, ({ page }) => playJoinedChapter(page, false, act, first, after));
}
