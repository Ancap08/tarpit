# Milestone 65: the 3D look as the default

Scope: `docs/SCOPE-v5.md`, milestone 65. Branch `m63-world`.

## What a player gets

| Visit | Look | Interface | Layout on a phone held sideways |
|---|---|---|---|
| Fresh player (no `tarpit.look` stored) | 3D | new | A (floating) |
| Home Screen app (`start_url` `./`) | 3D | new | A |
| Stored Classic or Painted | kept | old | as before |
| Stored 3D | 3D | new | A |
| `?test=1` | Classic | old | as before |
| `?look=classic` / `?look=painted` | that look, this visit only; nothing stored | old | as before |
| `?look=3d` (alone) | the 3D review scenario, as before | as before | as before |
| No WebGL 2, or a 3D file fails to load | Painted for that game; the choice stays 3D | new | A |
| Direct `?keep=` link | Painted | old | as before |
| Campaign Old Keep level for a 3D player | Painted | new | A |

- The title's Look choice has three buttons: Classic, Painted, 3D.
- A change that crosses between 3D and the other two reloads the page, because the canvas and interface are chosen when the page loads. A change between Classic and Painted does not reload. When storage cannot hold the choice (private mode, blocked storage), the reload carries it in the address for that visit.
- The 3D files stay on the on-demand cache, not the precache. `src/sim` is untouched.

## Rulings from the coordinator

- `?look=3d` alone stays the review scenario. Its scores are not recorded.
- A 3D player's campaign Old Keep plays in Painted under the new interface. It uses the existing path, with no reload. A browser test plays it and checks that progress is recorded.

## Evidence

Browser tests (PW_PORT=4174, `--workers=1`):

- `e2e/look3d-default.spec.ts`: covers a fresh player, a campaign level 1 in 3D, stored Painted and Classic, `?test=1` and `?look=`, the title switch with reloads, no WebGL 2, a failed `.glb`, `?keep=`, the Home Screen `start_url`, and a 3D player's campaign Keep that records progress.
- `e2e/look3d-readout.spec.ts` (ported from the verifier's stepped spec) and `e2e/look3d-onmap.spec.ts` (ported from the verifier's onmap spec).
- Specs updated for the new default: painted-verifier, painted-verifier-phone and painted-verifier-touch, plus the title key lists and `keepLook` pins in the specs that test Classic/Painted on a live visit.

Stills, as a fresh player sees them (no stored look, plain address):

- `m65-title-844x390.jpg`, `m65-level1-844x390.jpg`
- `m65-title-390x844.jpg`, `m65-level1-390x844.jpg`
- `m65-title-1280x800.jpg`, `m65-level1-1280x800.jpg`

Made with `scripts/art/m65Stills.ts`.

## Screenshot baselines expected to change

The title's Look row now has a third button, so every baseline that draws the old title's Look row changes. These baselines were not edited here. CI regenerates them, with Kyle's approval.

- `e2e/__screenshots__/visual.spec.ts/title.png`
- `e2e/__screenshots__/visual.spec.ts/title-hard.png`
- `e2e/__screenshots__/visual.spec.ts/title-best.png`
- `e2e/__screenshots__/visual-phone.spec.ts/phone-title.png`
- `e2e/__screenshots__/campaign-screens.spec.ts/first.png`
- `e2e/__screenshots__/campaign-screens-phone.spec.ts/first.png`

The level map, level card, result and in-game baselines do not draw the Look row, so they should not change.
