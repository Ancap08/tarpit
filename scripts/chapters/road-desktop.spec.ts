import { test } from '@playwright/test';
import { checkAccess, checkCitadelHandoff, playRoad } from './road';

test('the Citadel result leads to thirty consecutive wins on desktop', ({ page }) => playRoad(page, false));
test('locks, owner bests, settings, pause, replay, resume and direct links on desktop', ({ page }) => checkAccess(page, false));
test('the live 3D Citadel owner run requests siege sound and opens level 36 on desktop', ({ page }) => checkCitadelHandoff(page, false));
