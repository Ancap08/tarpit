# Level 21 board-camera art

Regenerate both orientations and both plate densities from the repository root
with the existing Blender and Python/Pillow art tools.

```sh
/Applications/Blender.app/Contents/MacOS/Blender -b --python-exit-code 1 -P scripts/art/keep_castle.py -- --board-camera "$(mktemp -d /tmp/tarpit-m59.XXXXXX)"
```

`--board-camera` builds from the original Old Keep miniature. It uses an
orthographic camera at 63° in portrait and 65° in wide. The image stretches
vertically by `1 / sin(elevation)` so the projected foot of a piece of masonry
uses the board's coordinates. The perspective rise on the long wall is off.
Separate layouts place the stair and curtain on each orientation's board.

The mode writes the transparent masonry and cast shadow plates in
`public/assets/keep` and their crop rectangles and anchors in
`src/game/keep/rentKeepProjection.json`. The shadow comes from a Cycles catcher
under the same enlarged studio key that lights the miniature. Its matte is
softened and tinted for the grassy dusk board. Window and torch light is in
the masonry exposure. The original perspective and weather modes retain their
existing entry points.
