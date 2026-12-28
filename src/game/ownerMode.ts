export const OWNER_MODE_KEY = 'tarpit.ownerMode';

function readOwnerMode(): boolean {
  // Shared chunks also run in the standalone board documents. Only the
  // campaign entry may interpret a link as a change to the owner preference.
  if (typeof window === 'undefined' || !document.getElementById('game')) return false;
  const choice = new URLSearchParams(window.location.search).get('owner');
  try {
    if (choice === '1') window.localStorage.setItem(OWNER_MODE_KEY, '1');
    if (choice === '0') window.localStorage.removeItem(OWNER_MODE_KEY);
    return window.localStorage.getItem(OWNER_MODE_KEY) === '1';
  } catch {
    return choice === '1';
  }
}

export const ownerMode = readOwnerMode();
