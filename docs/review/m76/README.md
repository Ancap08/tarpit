# Milestone 76: the upright phone in timber and brass

Branch `m76-upright-timber`. Kyle approved the look: the review switch
`&upright=timber` is gone and timber, brass and parchment are now the
upright phone's only look in the new interface.

## Where it applies

On an upright phone in the new interface: a page at most 480 CSS px wide
and at least half again as tall as it is wide. It does not apply to:

- **A tablet held upright.** It keeps the dark glass (teal) controls. The
  timber parts were sized for a phone's dock and header; a tablet was not
  in this milestone. A browser test checks a 768 x 1024 page stays teal.
- **The Old Keep's siege screens**, upright or sideways. They keep the dark
  glass. Their header carries the gate rules, a gate plate and a Repair
  button, which have no timber form yet; drawing only the shared controls
  in timber would mix the two looks on one screen.
- **Desktop and the old interface:** unchanged.

The teal drawing therefore stays in the code for those screens. What is no
longer drawn teal is the upright phone's header, dock, tower cards,
Special, Start Wave, speed, tower panel and pause panel.

## Pictures

- [upright-timber-sheet.jpg](upright-timber-sheet.jpg): one column to
  scroll on the phone. Each state at 390 x 844, before (teal) on the left and
  timber on the right; then in play at 360 x 640 and 430 x 932; then the
  sideways controls at 844 x 390.
- Single pictures at 390 x 844: `before-teal-<state>-390x844.jpg` and
  `timber-<state>-390x844.jpg`. The states: `play`, `tower` (its panel
  open), `choices` (its upgrade choices), `paused`, `held` (a reward held,
  its detail open), `offer` (a reward offered).
- `timber-play-360x640.jpg` and `timber-play-430x932.jpg`.
- `sideways-play-844x390.jpg` and `sideways-choices-844x390.jpg` (the
  upgrade descriptions now in ink).

The other sizes and states of the first round were dropped to keep the
folder under 4 MB; they added nothing the 390 x 844 pictures do not show.

Taken from the production build in headless Chromium on the Mac's GPU,
3D look, review scenario (`?test=1&ui=new&look=3d`), by
`node docs/review/m76/capture.mjs <base-url>`. The `before-teal-*`
pictures were taken at commit 37e09be, when the switch still existed; the
script no longer retakes them. For the `choices` pictures only, the
scenario's level-2 tower cap is lifted so the level-3 choices show.

## What changed

- **Header:** a timber plate edged in brass. The level's name is cream.
  Gold, Lives and Wave each sit on a strip of parchment with the sideways
  plate's coin, heart and pennant; the wave dots are brass studs. Sound and
  pause are iron discs ringed in brass.
- **"Next" line:** on a parchment tag as large as its words, as sideways,
  in dark ink. With one line it sits in the middle of the header's room
  under the stats (or under the tax line), so the band under it is no
  longer empty. The header and the board keep their sizes.
- **Dock:** one timber plate. Each tower card is the sideways card: a
  brass-edged frame, the whole tower in a lit window with its name under
  it in cream, its price on a parchment tag with a coin. Locked towers show
  an iron lock badge. Special is the forged plaque with the jewel (its
  label says "Ready" when the charge is back, as sideways), the speed
  button an iron disc.
- **Prices:** in the game's serif at teal's 25 px (at least 12 CSS px on a
  390 x 656 page). On a dimmed tag (locked, or more than the gold) the ink
  is darker than sideways, so every price is at least 4.5:1: locked
  `#4a3f2c` (4.8:1), too dear `#6e1a14` (5.4:1).
- **Gold warning:** a tap on a card the gold cannot buy turns the Gold
  number red ink (`#9c2a22`) on its parchment, as sideways, not teal's rose.
- **Start Wave:** the red painted banner. While it is not available it is
  the same banner unlit: a deep red, dull brass trim and studs, dim cream
  words. It no longer fades to a muddy brown-grey.
- **Tower panel:** timber with parchment buttons, as sideways; cream words
  on the timber, dark ink on the parchment.
- **Pause panel:** timber with a brass rule, a red painted Resume and
  parchment Restart and Level map.
- **Held rewards and reward cards:** already timber and parchment since
  milestone 74; unchanged.

Every control keeps the place and size it had in the teal layout.

## Everywhere in the new interface

- The held reward's detail box text is at least 13 CSS px on every page,
  both ways up (it was as small as 11.1).
- **Sideways upgrade choices:** their descriptions were pale mint on
  parchment (1.2:1). They are now in a soft ink, `#5a4a30`: 6.3:1
  on the parchment, 5.2:1 on its shaded foot. The reason line under a refused choice is the red
  ink. `themeContrast.test.ts` now checks the timber words (at least 4.5:1,
  including the unlit Start Wave).

The sideways pause panel is unchanged (out of scope).

## Checked by hand

- Level 19 (Window Tax and Curfew) and level 25 (Window Tax and Rationing,
  with the "2/4 towers" count) at 390 x 844: the tax line and the "Next"
  tag fit the header.
- Old Keep level 31 upright: dark glass, as above.

## Sizes measured

| Page | Smallest tap target | Smallest text |
| --- | --- | --- |
| 390 x 844 | 45.6 CSS px | 11.9 CSS px |
| 360 x 640 | 44.3 CSS px | 11.1 CSS px |
| 430 x 932 | 45.4 CSS px | 13.1 CSS px |

The smallest text is the tower names on the cards, at the device minimum on
the small phone.
