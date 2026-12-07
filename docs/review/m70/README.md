# Milestone 70 review notes: the Mountain Pass in the 3D look

## Crest heights (2026-12-07)

Kyle: "the crest needs to be pushed a little further." The crest (row 1, columns 11 to 21, the
Pass's high build cells) was raised by 1.5 times, in `src/game/look3d/boards/pass.ts`
(`rise`). The sim is unchanged.

| | Middle | Second step | End step |
|---|---:|---:|---:|
| Before | 34 px | 22 px | 11 px |
| Now | 51 px | 34 px | 17 px |

- The crag face has four bands of rock on the middle, two on each step (`slabs.ts`).
- Snow lies only from the crest's foot (board y 64) northward; none on the shelf below it.
- The road's climb up to the crest and its drop into the gorge have six worn risers each, each tread
  shaded below its lip, so the road reads darker where it climbs.
- On the shortest phone page (844 x 300, Safari with its tab bar), the crest's middle now stands
  above the floating layout's map box. A tap on a slab above the box counts as a tap on its cell
  (`Layout3d.onMap`, `camera.ts`). Without that, the crest could not go above about 36 px.
- Still true: no build cell is hidden from either camera, every cell takes its taps (lens tests),
  and the goat track and its entrance are unchanged.

Stills: `pass-crest51-844x390.jpg`, `pass-crest51-1280x800.jpg`, `pass-crest51-wave-844x390.jpg`,
`pass-crest51-closeup-844x390.jpg` (the earlier 34 px stills are `pass-844x390.jpg`,
`pass-1280x800.jpg` and `pass-crest-844x390.jpg`).
