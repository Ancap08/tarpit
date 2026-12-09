# Milestone 74: the wave reward cards

Branch `m74-reward-cards`. New interface only; the old interface keeps its
panel. Two versions were shown to Kyle behind a review switch; he picked
version A, which is now the only one (the switch and version B are gone).

## Pictures

- [reward-cards-sheet.jpg](reward-cards-sheet.jpg): before at 844 x 390,
  then as shipped at 844 x 390 (an iPhone inside its safe areas), 667 x 375
  with two rewards held, 1280 x 800 with a mouse and keyboard (key marks
  shown) and 390 x 844 upright.
- Single pictures beside it: `before-844x390.jpg`, `844x390.jpg`,
  `844x390-long-held.jpg` (the longest names and two-line effects, two
  rewards held), `844x390-pressed.jpg` (the middle card held down),
  `844x390-chip.jpg` and `390x844-chip.jpg` (a held reward tapped: its chip
  lit and its detail box), `667x375.jpg`, `667x375-held.jpg`,
  `390x844.jpg`, `1280x800.jpg`.

Captured in headless Chromium (GPU) from the production build with
`?test=1&ui=new&look=3d&layout=a`, the panel opened with chosen rewards
as "Wave 2 reward".

## The cards

A parchment card in a timber frame with brass corner plates, the reward's
picture in a large brass medallion, the name, a brass rule, the effect. The
title is the red painted banner of Start Wave. Side by side on a landscape
page; upright, stacked rows as wide as the header and the dock. Held down,
a card sinks 3 px, loses its shadow, its brass brightens and its parchment
dims a step. Held rewards are small brass medallions, the tapped one lit;
its detail box is parchment in a brass-cornered frame.

The panel stays clear of the corner plates, the dock and the held-reward
chips: on a page where the chips run down the left edge (667 x 375), the
cards narrow, centred, to keep off them. A two-line effect is wrapped so
its lines are even.

## Trying it on the phone

On the phone, sideways, the default visit (3D look, new interface): any
level with a reward after wave 1, such as 11 Window Money, 12 The
Quickstep, 13, 16, 17 Closing Time or 19 The Sash Levy. Add `?owner=1` to
the address if those levels are not open yet.

## Faults fixed

- The effects were hidden when they did not fit at the phone's smallest
  text size (11.1 CSS px is about 20 canvas px at 0.56 CSS px per canvas
  px): the cards were a fixed 168 px tall. The cards are now laid out from
  the measured text and grow rather than hide it.
- The key letters were hidden for the same reason while their boxes stayed
  drawn. Key marks are drawn only with a keyboard (a fine pointer, or once a
  key is pressed) and always with their letter.
- A pressed card never showed pressed, and a tapped chip never lit: the
  overlay the new interface draws on was not told their drawing had changed
  (DEVLOG.md, 2026-12-08).
