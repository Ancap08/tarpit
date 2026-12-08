# Milestone 74: the wave reward cards

Branch `m74-reward-cards`. New interface only; the old interface keeps its
panel. Two versions behind a review switch; without it, version A.

## Pictures

- Before, 844 x 390: [before-844x390.jpg](before-844x390.jpg). Every effect
  hidden, an empty key box in each card's corner.
- Version A: [version-a-sheet.jpg](version-a-sheet.jpg)
- Version B: [version-b-sheet.jpg](version-b-sheet.jpg)
- Each sheet shows 844 x 390 (an iPhone inside its safe areas), the middle
  card held down, a held reward tapped, 667 x 375, 1280 x 800 with a mouse
  and keyboard (key marks shown), and 390 x 844 upright with and without a
  held reward's detail. The single pictures are beside the sheets
  (`a-*.jpg`, `b-*.jpg`).

Captured in headless Chromium (GPU) from the production build with
`?test=1&ui=new&look=3d&layout=a&rewards=a|b`, the panel opened with
Long Barrels, Keen Arrows and War Chest as "Wave 2 reward".

## The two versions

- **A** (`&rewards=a`, the default): a parchment card in a timber frame
  with brass corner plates, the reward's picture in a large brass medallion,
  the name, a brass rule, the effect. The title is the red painted banner of
  Start Wave.
- **B** (`&rewards=b`): a wide timber plaque per reward, stacked; the
  picture in a dark lit window as on the tower cards, the name and effect on
  a parchment strip. The title is a parchment scroll.

Held down, a card sinks 3 px, loses its shadow, its brass brightens and its
parchment darkens. The held-reward chips are small medallions (A) or small
windows (B); the tapped one is lit. The detail box is parchment in a
brass-cornered frame (A) or a timber plate with the effect on parchment (B).

## Trying it on the phone

On the phone, sideways, the default visit (3D look, new interface):

- `/?rewards=a` or `/?rewards=b`, then any level with a reward after wave 1:
  11 Window Money, 12 The Quickstep, 13, 16, 17 Closing Time or 19 The Sash
  Levy. Add `&owner=1` if those levels are not open yet.

## Faults fixed

- The effects were hidden when they did not fit at the phone's smallest
  text size (11.1 CSS px is 19.8 canvas px at 0.56 CSS px per canvas px):
  the cards were a fixed 168 px tall. The cards are now laid out from the
  measured text and grow rather than hide it.
- The key letters were hidden for the same reason while their boxes stayed
  drawn. Key marks are drawn only with a keyboard (a fine pointer, or once a
  key is pressed) and always with their letter.
- A pressed card never showed pressed: the overlay the new interface draws
  on was not told the card's drawing had changed.
