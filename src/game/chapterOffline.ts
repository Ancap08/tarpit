import cannonUrl from '../../assets/art-painted/cannon-2x.png?url';
import caveUrl from '../../assets/art-painted/cave-2x.png?url';
import musketeerUrl from '../../assets/art-painted/musketeer-2x.png?url';
import redcoatUrl from '../../assets/art-painted/shieldbearer-2x.png?url';
import tarPitUrl from '../../assets/art-painted/tar-pit-2x.png?url';
import townUrl from '../../assets/art-painted/town-2x.png?url';
import houndUrl from '../../assets/art-painted/wolf-2x.png?url';
import longbowUrl from '../../assets/art-painted/longbow-2x.png?url';
import firePotUrl from '../../assets/art-painted/fire-pot-2x.png?url';
import goblinUrl from '../../assets/art-painted/goblin-2x.png?url';
import harpyUrl from '../../assets/art-painted/harpy-2x.png?url';
import harpyShadowUrl from '../../assets/art-painted/harpy-shadow-2x.png?url';
import guardUrl from '../../assets/art-painted/guard-2x.png?url';
import arrowUrl from '../../assets/art-painted/arrow-2x.png?url';
import flameUrl from '../../assets/art-painted/flame-2x.png?url';
import kingUrl from '../../assets/art-painted/grumblemaw-2x.png?url';
import trollUrl from '../../assets/art-painted/troll-2x.png?url';

// Only players who have reached the Citadel need the next boards. Fetch
// through the active worker, including after a deployment changes controller.
// Keep the install small, and never hold up the title or a player's taps.
let watching = false;
export function prepareChapterArt() {
  if (watching || !import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  watching = true;
  const sheets = [cannonUrl, caveUrl, musketeerUrl, redcoatUrl,
    tarPitUrl, townUrl, houndUrl,
    longbowUrl, firePotUrl, goblinUrl,
    harpyUrl, harpyShadowUrl, guardUrl,
    arrowUrl, flameUrl, kingUrl, trollUrl];
  const warm = () => {
    if (!navigator.serviceWorker.controller || !navigator.onLine) return;
    for (const url of sheets) {
      if (!url.startsWith('data:')) void fetch(url, { priority: 'low' }).catch(() => undefined);
    }
  };
  navigator.serviceWorker.addEventListener('controllerchange', warm);
  window.addEventListener('online', warm);
  warm();
}
