# Milestone 76: the upright phone in timber and brass

Branch `m76-upright-timber`. Pictures first: the new look is behind a
review switch, so nothing changes for players until Kyle decides.

## Trying it on the phone

Hold the phone upright and add `&upright=timber` to the address of the
game in the new interface, for example
`?ui=new&look=3d&upright=timber` (the 3D review scenario) or the default
visit with `?upright=timber`. It applies on an upright phone only (a page
at most 480 CSS px wide and at least half again as tall as it is wide), not
on a tablet, not sideways and not on the Old Keep's siege screens.

## Pictures

- [upright-timber-sheet.jpg](upright-timber-sheet.jpg): one column to
  scroll on the phone. Each state at 390 x 844, today on the left and timber
  on the right; then in play at 360 x 640 and 430 x 932; then the sideways
  controls at 844 x 390 above the upright timber screen.
- Single pictures, each state at 390 x 844, 360 x 640 and 430 x 932:
  `today-<state>-<size>.jpg` and `timber-<state>-<size>.jpg`, and the
  sideways controls `sideways-<state>-844x390.jpg`. The states: `play`,
  `tower` (its panel open), `choices` (its upgrade choices), `paused`,
  `held` (a reward held, its detail open), `offer` (a reward offered).

Taken from the production build in headless Chromium on the Mac's GPU,
3D look, review scenario (`?test=1&ui=new&look=3d`), by
`node docs/review/m76/capture.mjs` against `npx vite preview --port 4176`.
For the `choices` pictures only, the scenario's level-2 tower cap is lifted
so the level-3 choices show.

## What changed (with the switch)

- **Header:** a timber plate edged in brass. The level's name and the
  "Next" line are cream. Gold, Lives and Wave each sit on a strip of
  parchment with the sideways plate's coin, heart and pennant; the wave
  dots are brass studs. Sound and pause are iron discs ringed in brass.
- **Dock:** one timber plate. Each tower card is the sideways card: a
  brass-edged frame, the whole tower in a lit window with its name under
  it in cream, its price on a parchment tag with a coin. Locked towers show
  an iron lock badge. Special is the forged plaque with the jewel (it fills
  as the charge comes back), Start Wave the red painted banner, the speed
  button an iron disc.
- **Tower panel:** timber with parchment buttons, as sideways; its words
  are cream on the timber and dark ink on the parchment.
- **Pause panel:** timber with a brass rule, a red painted Resume and
  parchment Restart and Level map.
- **Held rewards and reward cards:** already timber and parchment since
  milestone 74; unchanged.

Every control is in the same place at the same size as today (the browser
test compares them). Sound and pause keep their 91 px tap boxes; only their
discs are drawn smaller, on the header's top row, so they stay clear of the
stats under them.

## Everywhere in the new interface (not behind the switch)

The held reward's detail box text is at least 13 CSS px on every page,
both ways up (it was as small as 11.1). A two-line effect is evened so no
word is left alone on the second line.

## Sizes measured (with the switch)

| Page | Smallest tap target | Smallest text |
| --- | --- | --- |
| 390 x 844 | 45.6 CSS px | 11.9 CSS px |
| 360 x 640 | 44.3 CSS px | 11.1 CSS px |
| 430 x 932 | 45.4 CSS px | 13.1 CSS px |

The same as today: no tap target was under 44 CSS px, so none was resized.
The smallest text is the tower names on the cards, at the device minimum on
the small phone.

## What I was unsure about

- **Sound and pause discs.** Their tap boxes reach down over the stats row,
  so a full-size disc would cover the Wave number. I drew them 42 canvas px
  (27 CSS px on a 390 phone, 20 on a 360 one) on the top row. They read
  well in the pictures, but they are smaller than the sideways discs.
- **Start Wave while a wave runs** is the dimmed banner, as sideways. It is
  plainly "not now", but it is darker than today's teal.

## Choices for Kyle

1. **Make it the default upright?** If yes, the switch goes and the timber
   becomes the only upright look in the new interface.
2. **The sideways pause panel** is still the white paper sheet
   (`sideways-paused-844x390.jpg`). Upright it is now timber. I would make
   sideways match in a follow-up; it was outside this milestone.

## Found on the way (sideways, not changed)

On the sideways screen the upgrade choices' descriptions are pale mint on
parchment and almost unreadable (`sideways-choices-844x390.jpg`, "Hits
almost twice as hard"). Upright in timber they are dark ink. The same fix
would take a few lines for sideways; recommended as a follow-up.
