import { test } from '@playwright/test';
import { checkAccess, checkCitadelHandoff, playRoad } from './road';

test('the Citadel result leads to thirty consecutive wins on phone', ({ page }) => playRoad(page, true));
test('locks, owner bests, settings, pause, replay, resume and direct links on phone', ({ page }) => checkAccess(page, true));
test('a full 3D Citadel win opens level 36 in the regular campaign on phone', ({ page }) => checkCitadelHandoff(page, true));
