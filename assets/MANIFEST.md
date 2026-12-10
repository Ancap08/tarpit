# Asset manifest

Every file under `assets/`, `docs/art/` and `public/icons/` is listed here
with its source, author and license. Third-party art uses CC0 or CC-BY
with a credit line in Notes (`Credit: ...`) as specified in docs/SCOPE-v3.md.
Repo-generated work carries MIT. Libre Caslon Text and Inter carry SIL OFL
1.1. Their rows pin each file by SHA-256 and name the bundled license.
`npm run check:assets` (scripts/check-asset-manifest.ts) fails CI if a file
is missing from the table, carries another license, or a row points at no
file. Markdown files (this manifest, `docs/art/INVENTORY.md`) are project
docs under the repo's MIT license and are not listed.

Paths are repo-relative and matched exactly. Keep the table's header as is:
the checker looks for it.

| Path | Source | Author | License | Notes |
|---|---|---|---|---|
| `docs/art/mockups/A-ninja-adventure.png` | Composite: a Tarpit screenshot plus crops from https://pixel-boy.itch.io/ninja-adventure-asset-pack | Tarpit agents; sprites by Pixel-boy and AAA (Ninja Adventure) | CC0 1.0 | Mockup derived from CC0 sources, see docs/art/INVENTORY.md |
| `docs/art/mockups/A-ninja-adventure-2x.png` | Composite: a Tarpit screenshot plus crops from https://pixel-boy.itch.io/ninja-adventure-asset-pack | Tarpit agents; sprites by Pixel-boy and AAA (Ninja Adventure) | CC0 1.0 | Mockup derived from CC0 sources, see docs/art/INVENTORY.md |
| `docs/art/mockups/closeups.png` | Composite: a Tarpit screenshot plus crops from https://pixel-boy.itch.io/ninja-adventure-asset-pack and https://0x72.itch.io/dungeontileset-ii | Tarpit agents; sprites by Pixel-boy and AAA (Ninja Adventure) and 0x72 | CC0 1.0 | Mockup derived from CC0 sources, see docs/art/INVENTORY.md |
| `docs/art/mockups/B-0x72.png` | Composite: a Tarpit screenshot plus crops from https://0x72.itch.io/dungeontileset-ii | Tarpit agents; sprites by 0x72 | CC0 1.0 | Mockup derived from CC0 sources, see docs/art/INVENTORY.md |
| `docs/art/mockups/C-shapes-animated.png` | A Tarpit screenshot with Pillow-drawn insets | Tarpit agents | CC0 1.0 | Mockup; no pack sprites. See docs/art/INVENTORY.md |
| `assets/sprites/goblin.png` | https://pixel-boy.itch.io/ninja-adventure-asset-pack (`Actor/Character/GreenPig/SpriteSheet.png`, unchanged) | Pixel-boy and AAA (Ninja Adventure) | CC0 1.0 | Placeholder until v5; layout in src/game/anim/sheets.ts |
| `assets/sprites/troll.png` | https://pixel-boy.itch.io/ninja-adventure-asset-pack (`Actor/Monster/Cyclope/SpriteSheet.png`, unchanged) | Pixel-boy and AAA (Ninja Adventure) | CC0 1.0 | Placeholder until v5; layout in src/game/anim/sheets.ts |
| `assets/sprites/wolf.png` | https://pixel-boy.itch.io/ninja-adventure-asset-pack (`Actor/Animal/Hyena/SpriteSheet.png`, unchanged) | Pixel-boy and AAA (Ninja Adventure) | CC0 1.0 | Placeholder until v5; layout in src/game/anim/sheets.ts |
| `assets/sprites/harpy.png` | https://pixel-boy.itch.io/ninja-adventure-asset-pack (`Actor/Monster/BlueBat/SpriteSheet.png`, unchanged) | Pixel-boy and AAA (Ninja Adventure) | CC0 1.0 | Placeholder until v5; layout in src/game/anim/sheets.ts |
| `assets/sprites/shieldbearer.png` | https://pixel-boy.itch.io/ninja-adventure-asset-pack (`Actor/Character/Knight/SpriteSheet.png`, unchanged) | Pixel-boy and AAA (Ninja Adventure) | CC0 1.0 | Placeholder until v5; layout in src/game/anim/sheets.ts |
| `assets/sprites/boss.png` | https://pixel-boy.itch.io/ninja-adventure-asset-pack (`Actor/Boss/DemonCyclop/Walk.png`, unchanged) | Pixel-boy and AAA (Ninja Adventure) | CC0 1.0 | Placeholder until v5 (Grumblefoot, milestone 23); layout in src/game/anim/sheets.ts |
| `assets/sprites/boss-hit.png` | https://pixel-boy.itch.io/ninja-adventure-asset-pack (`Actor/Boss/DemonCyclop/Hit.png`, unchanged) | Pixel-boy and AAA (Ninja Adventure) | CC0 1.0 | Placeholder until v5 (Grumblefoot's hit flash, milestone 23); layout in src/game/anim/sheets.ts |
| `public/icons/icon-192.png` | `scripts/make-icons.ts` (drawn in code, no source art) | Tarpit agents | MIT | Home-screen icon 192 px, milestone 32a |
| `public/icons/icon-512.png` | `scripts/make-icons.ts` (drawn in code, no source art) | Tarpit agents | MIT | Home-screen icon 512 px, milestone 32a |
| `public/icons/icon-maskable-512.png` | `scripts/make-icons.ts` (drawn in code, no source art) | Tarpit agents | MIT | Home-screen icon 512 px, maskable (drawing in the central 80%), milestone 32a |
| `public/icons/apple-touch-icon.png` | `scripts/make-icons.ts` (drawn in code, no source art) | Tarpit agents | MIT | Home-screen icon 180 px for iOS, milestone 32a |
| `assets/art-painted/arrow-1x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/arrow-1x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/arrow-2x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/arrow-2x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/berry-bush-1x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/berry-bush-1x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/berry-bush-2x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/berry-bush-2x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/birch-1x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/birch-1x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/birch-2x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/birch-2x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/bush-1x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/bush-1x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/bush-2x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/bush-2x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/cannon-1x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/cannon-1x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/cannon-2x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/cannon-2x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/cannonball-1x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/cannonball-1x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/cannonball-2x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/cannonball-2x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/cave-1x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/cave-1x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/cave-2x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/cave-2x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/cottage-1x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/cottage-1x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/cottage-2x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/cottage-2x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/fire-pot-1x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/fire-pot-1x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/fire-pot-2x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/fire-pot-2x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/flame-1x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/flame-1x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/flame-2x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/flame-2x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/goblin-1x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/goblin-1x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/goblin-2x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/goblin-2x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/grumblefoot-1x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/grumblefoot-1x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/grumblefoot-2x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/grumblefoot-2x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/grumblemaw-1x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/grumblemaw-1x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/grumblemaw-2x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/grumblemaw-2x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/guard-1x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/guard-1x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/guard-2x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/guard-2x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/harpy-1x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/harpy-1x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/harpy-2x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/harpy-2x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/harpy-shadow-1x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/harpy-shadow-1x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/harpy-shadow-2x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/harpy-shadow-2x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/longbow-1x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/longbow-1x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/longbow-2x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/longbow-2x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/meadow-1x.json` | `scripts/art/build_slice.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/meadow-1x.png` | `scripts/art/build_slice.py` | Tarpit agents | MIT | Generated Meadow ground |
| `assets/art-painted/meadow-2x.json` | `scripts/art/build_slice.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/meadow-2x.png` | `scripts/art/build_slice.py` | Tarpit agents | MIT | Generated Meadow ground |
| `assets/art-painted/mortar-1x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/mortar-1x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/mortar-2x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/mortar-2x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/mortar-shell-1x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/mortar-shell-1x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/mortar-shell-2x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/mortar-shell-2x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/musketeer-1x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/musketeer-1x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/musketeer-2x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/musketeer-2x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/oak-1x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/oak-1x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/oak-2x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/oak-2x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/shieldbearer-1x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/shieldbearer-1x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/shieldbearer-2x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/shieldbearer-2x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/spruce-1x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/spruce-1x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/spruce-2x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/spruce-2x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/tar-glob-1x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/tar-glob-1x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/tar-glob-2x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/tar-glob-2x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/tar-pit-1x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/tar-pit-1x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/tar-pit-2x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/tar-pit-2x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/troll-1x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/troll-1x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/troll-2x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/troll-2x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/wolf-1x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/wolf-1x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/wolf-2x.json` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Frame layout |
| `assets/art-painted/wolf-2x.png` | `scripts/art/slice_sheets.py` | Tarpit agents | MIT | Generated painted sprite atlas |
| `assets/art-painted/packed/meadow-1x.webp` | `scripts/art/pack_painted.py` | Tarpit agents | MIT | Painted map ground |
| `assets/art-painted/packed/meadow-2x.webp` | `scripts/art/pack_painted.py` | Tarpit agents | MIT | Painted map ground |
| `assets/art-painted/packed/riverbend-1x.webp` | `scripts/art/pack_painted.py` | Tarpit agents | MIT | Painted map ground |
| `assets/art-painted/packed/riverbend-2x.webp` | `scripts/art/pack_painted.py` | Tarpit agents | MIT | Painted map ground |
| `assets/art-painted/packed/shared-1x.json` | `scripts/art/pack_painted.py` | Tarpit agents | MIT | Packed frame layout |
| `assets/art-painted/packed/shared-1x.webp` | `scripts/art/pack_painted.py` | Tarpit agents | MIT | Packed painted sprites and effects |
| `assets/art-painted/packed/shared-2x.json` | `scripts/art/pack_painted.py` | Tarpit agents | MIT | Packed frame layout |
| `assets/art-painted/packed/shared-2x.webp` | `scripts/art/pack_painted.py` | Tarpit agents | MIT | Packed painted sprites and effects |
| `assets/art-painted/packed/switchback-1x.webp` | `scripts/art/pack_painted.py` | Tarpit agents | MIT | Painted map ground |
| `assets/art-painted/packed/switchback-2x.webp` | `scripts/art/pack_painted.py` | Tarpit agents | MIT | Painted map ground |
| `assets/art-painted/switchback-1x.json` | `scripts/art/build_slice.py` | Tarpit agents | MIT | Painted ground frame layout |
| `assets/art-painted/switchback-1x.png` | `scripts/art/build_slice.py` | Tarpit agents | MIT | Painted map ground |
| `assets/art-painted/switchback-2x.json` | `scripts/art/build_slice.py` | Tarpit agents | MIT | Painted ground frame layout |
| `assets/art-painted/switchback-2x.png` | `scripts/art/build_slice.py` | Tarpit agents | MIT | Painted map ground |
| `assets/art-painted/riverbend-1x.json` | `scripts/art/build_slice.py` | Tarpit agents | MIT | Painted ground frame layout |
| `assets/art-painted/riverbend-1x.png` | `scripts/art/build_slice.py` | Tarpit agents | MIT | Painted map ground |
| `assets/art-painted/riverbend-2x.json` | `scripts/art/build_slice.py` | Tarpit agents | MIT | Painted ground frame layout |
| `assets/art-painted/riverbend-2x.png` | `scripts/art/build_slice.py` | Tarpit agents | MIT | Painted map ground |
| `docs/art/painted-maps/meadow-landscape-empty.jpg` | `scripts/art/review_painted.ts` | Tarpit agents | MIT | Painted game capture |
| `docs/art/painted-maps/meadow-landscape-midwave.jpg` | `scripts/art/review_painted.ts` | Tarpit agents | MIT | Painted game capture |
| `docs/art/painted-maps/meadow-phone-empty.jpg` | `scripts/art/review_painted.ts` | Tarpit agents | MIT | Painted game capture |
| `docs/art/painted-maps/meadow-phone-midwave.jpg` | `scripts/art/review_painted.ts` | Tarpit agents | MIT | Painted game capture |
| `docs/art/painted-maps/riverbend-landscape-empty.jpg` | `scripts/art/review_painted.ts` | Tarpit agents | MIT | Painted game capture |
| `docs/art/painted-maps/riverbend-landscape-midwave.jpg` | `scripts/art/review_painted.ts` | Tarpit agents | MIT | Painted game capture |
| `docs/art/painted-maps/riverbend-phone-empty.jpg` | `scripts/art/review_painted.ts` | Tarpit agents | MIT | Painted game capture |
| `docs/art/painted-maps/riverbend-phone-midwave.jpg` | `scripts/art/review_painted.ts` | Tarpit agents | MIT | Painted game capture |
| `docs/art/painted-maps/switchback-landscape-empty.jpg` | `scripts/art/review_painted.ts` | Tarpit agents | MIT | Painted game capture |
| `docs/art/painted-maps/switchback-landscape-midwave.jpg` | `scripts/art/review_painted.ts` | Tarpit agents | MIT | Painted game capture |
| `docs/art/painted-maps/switchback-landscape-valid.jpg` | `scripts/art/review_painted.ts` | Tarpit agents | MIT | Painted game capture |
| `docs/art/painted-maps/switchback-landscape-invalid.jpg` | `scripts/art/review_painted.ts` | Tarpit agents | MIT | Painted game capture |
| `docs/art/painted-maps/switchback-phone-empty.jpg` | `scripts/art/review_painted.ts` | Tarpit agents | MIT | Painted game capture |
| `docs/art/painted-maps/switchback-phone-midwave.jpg` | `scripts/art/review_painted.ts` | Tarpit agents | MIT | Painted game capture |
| `docs/art/painted-maps/verifier/meadow-landscape-guards-wave8.jpg` | `scripts/art/verifier_painted_maps.ts` | Tarpit agents | MIT | Verifier capture of the painted game (milestone 43) |
| `docs/art/painted-maps/verifier/riverbend-landscape-fire-arrows-wave8.jpg` | `scripts/art/verifier_painted_maps.ts` | Tarpit agents | MIT | Verifier capture of the painted game (milestone 43) |
| `docs/art/painted-maps/verifier/riverbend-phone-barricade-wave8.jpg` | `scripts/art/verifier_painted_maps.ts` | Tarpit agents | MIT | Verifier capture of the painted game (milestone 43) |
| `docs/art/painted-maps/verifier/riverbend-phone-magnifier-trail-and-grass.jpg` | `scripts/art/verifier_painted_maps.ts` | Tarpit agents | MIT | Verifier capture of the painted game (milestone 43) |
| `docs/art/painted-maps/verifier/switchback-landscape-tar-barrel-wave8.jpg` | `scripts/art/verifier_painted_maps.ts` | Tarpit agents | MIT | Verifier capture of the painted game (milestone 43) |
| `docs/art/painted-maps/verifier/switchback-phone-fire-arrows-wave8.jpg` | `scripts/art/verifier_painted_maps.ts` | Tarpit agents | MIT | Verifier capture of the painted game (milestone 43) |
| `docs/art/slice-meadow/meadow-comparison-phone.png` | `scripts/art/slice_mocks.py` | Tarpit agents | MIT | Painted Meadow review with tracked game capture. Original Goblin sprite by Pixel-boy and AAA (Ninja Adventure), CC0 1.0. |
| `docs/art/slice-meadow/meadow-comparison.png` | `scripts/art/slice_mocks.py` | Tarpit agents | MIT | Painted Meadow review with tracked game capture. Original Goblin sprite by Pixel-boy and AAA (Ninja Adventure), CC0 1.0. |
| `docs/art/slice-meadow/meadow-contact.png` | `scripts/art/slice_mocks.py` | Tarpit agents | MIT | Painted Meadow review |
| `docs/art/spike-v5/comparison.png` | `scripts/art/build_spike.py` | Tarpit agents | MIT | Generated Blender art study with tracked game capture. Original game sprites by Pixel-boy and AAA (Ninja Adventure), CC0 1.0. |
| `docs/art/theme/assessor.jpg` | `scripts/art/review_theme.ts` | Tarpit agents | MIT | Milestone 44b painted character review |
| `docs/art/theme/characters.jpg` | `scripts/art/theme_sheet.py` | Tarpit agents | MIT | Milestone 44b painted character review |
| `docs/art/theme/king.jpg` | `scripts/art/review_theme.ts` | Tarpit agents | MIT | Milestone 44b painted character review |
| `docs/art/theme/meadow-landscape.jpg` | `scripts/art/review_theme.ts` | Tarpit agents | MIT | Milestone 44b painted character review |
| `docs/art/theme/meadow-phone.jpg` | `scripts/art/review_theme.ts` | Tarpit agents | MIT | Milestone 44b painted character review |
| `docs/art/theme/riverbend-landscape.jpg` | `scripts/art/review_theme.ts` | Tarpit agents | MIT | Milestone 44b painted character review |
| `docs/art/theme/riverbend-phone.jpg` | `scripts/art/review_theme.ts` | Tarpit agents | MIT | Milestone 44b painted character review |
| `docs/art/theme/switchback-landscape.jpg` | `scripts/art/review_theme.ts` | Tarpit agents | MIT | Milestone 44b painted character review |
| `docs/art/theme/switchback-phone.jpg` | `scripts/art/review_theme.ts` | Tarpit agents | MIT | Milestone 44b painted character review |
| `docs/art/theme/verifier/hound-beside-squad.jpg` | `scripts/art/review_theme.ts` | Tarpit agents | MIT | Milestone 44b verifier capture: Hound and the four Guards in a phone crop |
| `docs/art/theme/verifier/meadow-landscape-1x.jpg` | `scripts/art/review_theme.ts` | Tarpit agents | MIT | Milestone 44b verifier capture: Meadow staged crowd, landscape 1x |
| `docs/art/theme/verifier/riverbend-landscape-1x.jpg` | `scripts/art/review_theme.ts` | Tarpit agents | MIT | Milestone 44b verifier capture: Riverbend staged crowd, landscape 1x |
| `docs/art/theme/verifier/riverbend-phone-1x.jpg` | `scripts/art/review_theme.ts` | Tarpit agents | MIT | Milestone 44b verifier capture: Riverbend staged crowd, phone 1x |
| `docs/art/theme/verifier/switchback-landscape-1x.jpg` | `scripts/art/review_theme.ts` | Tarpit agents | MIT | Milestone 44b verifier capture: Switchback staged crowd, landscape 1x |
| `docs/art/theme/verifier/tar-burn-main-over-branch.jpg` | `scripts/art/review_theme.ts` | Tarpit agents | MIT | Milestone 44b verifier capture: Tar and burn tints, main (top) over 44b (bottom) |
| `assets/fonts/OFL.txt` | https://github.com/google/fonts/blob/main/ofl/librecaslontext/OFL.txt | The Libre Caslon Text Project Authors | SIL OFL 1.1 | License file: assets/fonts/OFL.txt; SHA-256: a294245c822c5aa9fd9a9f3189418e99415428be5fecadf797793d5d8f6a3ad3 |
| `assets/fonts/LibreCaslonText-Bold-latin.woff2` | https://fonts.gstatic.com/s/librecaslontext/v5/DdT578IGsGw1aF1JU10PUbTvNNaDMfID8vdkPx6esdPs.woff2 | The Libre Caslon Text Project Authors | SIL OFL 1.1 | License file: assets/fonts/OFL.txt; SHA-256: 7dc7dc90fb6e140dcdfbfd85aae2bab1f368a448be129fecb953a8290501cef8 |
| `assets/fonts/LibreCaslonText-Regular-latin.woff2` | https://fonts.gstatic.com/s/librecaslontext/v5/DdT878IGsGw1aF1JU10PUbTvNNaDMfq41-JJHRO0.woff2 | The Libre Caslon Text Project Authors | SIL OFL 1.1 | License file: assets/fonts/OFL.txt; SHA-256: 1471d8a9f22ba5c42c597c2dc582030297027d3e4c3b59a55aec81678f80485b |
| `assets/fonts/OFL-Inter.txt` | https://raw.githubusercontent.com/rsms/inter/master/LICENSE.txt | Copyright 2016 The Inter Project Authors | SIL OFL 1.1 | License file: assets/fonts/OFL-Inter.txt; 4,380 bytes; SHA-256: 262481e844521b326f5ecd053e59b98c8b2da78c8ee1bdbb6e8174305e54935a |
| `assets/fonts/Inter-Latin-Variable.woff2` | https://fonts.gstatic.com/s/inter/v20/UcC73FwrK3iLTeHuS_nVMrMxCp50SjIa1ZL7W0Q5nw.woff2 | Copyright 2016 The Inter Project Authors | SIL OFL 1.1 | License file: assets/fonts/OFL-Inter.txt; Latin-subset variable font; 48,432 bytes; SHA-256: c940764593d0fe5d596be327ca7558855e018039fb78509aa21921fd3644c3e4 |
| `assets/art-painted/town-1x.png` | `scripts/art/town.py` | Tarpit agents | MIT | Original painted exit miniatures in two layouts |
| `assets/art-painted/town-1x.json` | `scripts/art/town.py` | Tarpit agents | MIT | Centered frame layout |
| `assets/art-painted/town-2x.png` | `scripts/art/town.py` | Tarpit agents | MIT | Original painted exit miniatures in two layouts |
| `assets/art-painted/town-2x.json` | `scripts/art/town.py` | Tarpit agents | MIT | Centered frame layout |
| `assets/art-painted/sack-1x.png` | `scripts/art/town_sack.py` | Tarpit agents | MIT | Original painted buckskin purse with coin seal |
| `assets/art-painted/sack-1x.json` | `scripts/art/town_sack.py` | Tarpit agents | MIT | Centered frame layout |
| `assets/art-painted/sack-2x.png` | `scripts/art/town_sack.py` | Tarpit agents | MIT | Original painted buckskin purse with coin seal |
| `assets/art-painted/sack-2x.json` | `scripts/art/town_sack.py` | Tarpit agents | MIT | Centered frame layout |
| `assets/art-painted/royal-hoist-1x.png` | `scripts/art/royal_hoist.py` | Tarpit agents | MIT | Separate town and royal cloth for the banner hoist |
| `assets/art-painted/royal-hoist-1x.json` | `scripts/art/royal_hoist.py` | Tarpit agents | MIT | Centered frame layout |
| `assets/art-painted/royal-hoist-2x.png` | `scripts/art/royal_hoist.py` | Tarpit agents | MIT | Separate town and royal cloth for the banner hoist |
| `assets/art-painted/royal-hoist-2x.json` | `scripts/art/royal_hoist.py` | Tarpit agents | MIT | Centered frame layout |
| `assets/art-painted/tossed-hat-1x.png` | `scripts/art/town.py` | Tarpit agents | MIT | Separate painted felt hats tossed by the townsfolk |
| `assets/art-painted/tossed-hat-1x.json` | `scripts/art/town.py` | Tarpit agents | MIT | Centered frame layout |
| `assets/art-painted/tossed-hat-2x.png` | `scripts/art/town.py` | Tarpit agents | MIT | Separate painted felt hats tossed by the townsfolk |
| `assets/art-painted/tossed-hat-2x.json` | `scripts/art/town.py` | Tarpit agents | MIT | Centered frame layout |
| `assets/art-painted/town-portraits/untouched.webp` | `scripts/art/town_portraits.py` | Tarpit agents | MIT | Original result-page town in its untouched condition |
| `assets/art-painted/town-portraits/scuffed.webp` | `scripts/art/town_portraits.py` | Tarpit agents | MIT | Original result-page town in its scuffed condition |
| `assets/art-painted/town-portraits/battered.webp` | `scripts/art/town_portraits.py` | Tarpit agents | MIT | Original result-page town in its battered condition |
| `assets/art-painted/town-portraits/taken.webp` | `scripts/art/town_portraits.py` | Tarpit agents | MIT | Original result-page town in its taken condition |
| `assets/art-showpiece/showpiece-pasture-1x.webp` | `scripts/art/showpiece_pasture.py` | Tarpit agents | MIT | Original Meadow scenery atlas at 1× |
| `assets/art-showpiece/showpiece-pasture-2x.webp` | `scripts/art/showpiece_pasture.py` | Tarpit agents | MIT | Original Meadow scenery atlas at 2× |
| `assets/art-showpiece/showpiece-pasture.json` | `scripts/art/showpiece_pasture.py` | Tarpit agents | MIT | Scenery frame bounds and pivots |
| `docs/art/showpiece/landscape-crossfire.jpg` | `scripts/art/m47Media.ts` | Tarpit agents | MIT | Free play Meadow, mixed towers and collectors in wave 8 |
| `docs/art/showpiece/landscape-dusk.jpg` | `scripts/art/m47Media.ts` | Tarpit agents | MIT | Campaign level 1 landscape dusk capture |
| `docs/art/showpiece/landscape-morning.jpg` | `scripts/art/m47Media.ts` | Tarpit agents | MIT | Campaign level 1 landscape morning capture |
| `docs/art/showpiece/landscape.mp4` | `scripts/art/m47Media.ts` | Tarpit agents | MIT | Campaign level 1 landscape recording |
| `docs/art/showpiece/phone-crossfire.jpg` | `scripts/art/m47Media.ts` | Tarpit agents | MIT | Campaign level 1 phone crossfire capture |
| `docs/art/showpiece/phone-dusk.jpg` | `scripts/art/m47Media.ts` | Tarpit agents | MIT | Campaign level 1 phone dusk capture |
| `docs/art/showpiece/phone-morning.jpg` | `scripts/art/m47Media.ts` | Tarpit agents | MIT | Campaign level 1 phone morning capture |
| `docs/art/showpiece/phone.mp4` | `scripts/art/m47Media.ts` | Tarpit agents | MIT | Campaign level 1 phone recording |
| `public/assets/keep/crown-wide-half.webp` | `scripts/art/keep_castle.py` | Tarpit agents | MIT | Half-size plate. Belfry, observatory and inhabited ward in wide perspective |
| `public/assets/keep/crown-half.webp` | `scripts/art/keep_castle.py` | Tarpit agents | MIT | Half-size plate. Belfry, observatory and inhabited ward |
| `public/assets/keep/drift-half.webp` | `scripts/art/keep_weather.py` | Tarpit agents | MIT | Half-size plate. Wind-driven scud |
| `public/assets/keep/far-wide-half.webp` | `scripts/art/keep_castle.py` | Tarpit agents | MIT | Half-size plate. Rear ward and spires in wide perspective |
| `public/assets/keep/far-half.webp` | `scripts/art/keep_castle.py` | Tarpit agents | MIT | Half-size plate. Rear ward and spires |
| `public/assets/keep/gate-wide-half.webp` | `scripts/art/keep_castle.py` | Tarpit agents | MIT | Half-size plate. Vaulted passage, curtain wall and gun decks in wide perspective. Includes an opaque, sloped shale footing. |
| `public/assets/keep/gate-half.webp` | `scripts/art/keep_castle.py` | Tarpit agents | MIT | Half-size plate. Vaulted passage, curtain wall and gun decks. Includes an opaque, sloped shale footing. |
| `public/assets/keep/glow-half.webp` | `scripts/art/keep_weather.py` | Tarpit agents | MIT | Half-size plate. Torch and brazier light spill |
| `public/assets/keep/landscape-half.webp` | `scripts/art/keep_weather.py` | Tarpit agents | MIT | Half-size plate. Wide crag, ravine and ruined crossing |
| `public/assets/keep/lightning-wide-half.webp` | `scripts/art/keep_castle.py` | Tarpit agents | MIT | Half-size plate. Whole-model lightning exposure in wide perspective. Includes the shale footing in cold light. |
| `public/assets/keep/lightning-half.webp` | `scripts/art/keep_castle.py` | Tarpit agents | MIT | Half-size plate. Whole-model lightning exposure. Includes the shale footing in cold light. |
| `public/assets/keep/mist-half.webp` | `scripts/art/keep_weather.py` | Tarpit agents | MIT | Half-size plate. Road fog |
| `public/assets/keep/plinth-half.webp` | `scripts/art/keep_weather.py` | Tarpit agents | MIT | Half-size plate. Marked stone tower footprint |
| `public/assets/keep/portrait-half.webp` | `scripts/art/keep_weather.py` | Tarpit agents | MIT | Half-size plate. Portrait crag, ravine and gate approach |
| `public/assets/keep/rent-keep-portrait-half.webp` | `scripts/art/keep_castle.py` | Tarpit agents | MIT | Level 21 masonry in portrait at one source pixel per board pixel |
| `public/assets/keep/rent-keep-wide-half.webp` | `scripts/art/keep_castle.py` | Tarpit agents | MIT | Level 21 masonry in wide at one source pixel per board pixel |
| `public/assets/keep/rent-shadow-portrait-half.webp` | `scripts/art/keep_castle.py` | Tarpit agents | MIT | Level 21 portrait cast shadow at one source pixel per board pixel |
| `public/assets/keep/rent-shadow-wide-half.webp` | `scripts/art/keep_castle.py` | Tarpit agents | MIT | Level 21 wide cast shadow at one source pixel per board pixel |
| `public/assets/keep/road-wide-half.webp` | `scripts/art/keep_weather.py` | Tarpit agents | MIT | Half-size plate. Raised wide approach, barbican and stairs |
| `public/assets/keep/siege-blockade-half.webp` | `scripts/art/keep_weather.py` | Tarpit agents | MIT | Half-size plate. Stone and timber road closure |
| `public/assets/keep/siege-east-deck-half.webp` | `scripts/art/keep_weather.py` | Tarpit agents | MIT | Half-size plate. Thin eastern road deck at the curtain wall |
| `public/assets/keep/siege-gates-half.webp` | `scripts/art/keep_castle.py` | Tarpit agents | MIT | Half-size plate. Barbican and four gate conditions |
| `public/assets/keep/siege-portrait-half.webp` | `scripts/art/keep_weather.py` | Tarpit agents | MIT | Half-size plate. Converging roads, ravine and terraced yard in portrait. Includes the graded crag, rock at the join and baked wall contact shadows. |
| `public/assets/keep/siege-wide-half.webp` | `scripts/art/keep_weather.py` | Tarpit agents | MIT | Half-size plate. Converging roads, ravine and terraced yard in landscape. Includes the graded crag, rock at the join and baked wall contact shadows. |
| `public/assets/keep/sky-dawn-half.webp` | `scripts/art/keep_weather.py` | Tarpit agents | MIT | Half-size plate. Cold dawn and first light |
| `public/assets/keep/sky-half.webp` | `scripts/art/keep_weather.py` | Tarpit agents | MIT | Half-size plate. Storm shelf and western light shafts |
| `public/assets/keep/sky-night-half.webp` | `scripts/art/keep_weather.py` | Tarpit agents | MIT | Half-size plate. Night storm sky |
| `public/assets/keep/strike-half.webp` | `scripts/art/keep_castle.py` | Tarpit agents | MIT | Half-size plate. Hard lightning key on the keep in portrait. Includes the shale footing in cold light. |
| `public/assets/keep/strike-wide-half.webp` | `scripts/art/keep_castle.py` | Tarpit agents | MIT | Half-size plate. Hard lightning key on the keep in landscape. Includes the shale footing in cold light. |
| `public/assets/keep/wings-half.webp` | `scripts/art/keep_weather.py` | Tarpit agents | MIT | Half-size plate. Portrait scenery beyond the playable field |
| `public/assets/keep/crown-wide.webp` | `scripts/art/keep_castle.py` | Tarpit agents | MIT | Belfry, observatory and inhabited ward in wide perspective |
| `public/assets/keep/crown.webp` | `scripts/art/keep_castle.py` | Tarpit agents | MIT | Belfry, observatory and inhabited ward |
| `public/assets/keep/drift.webp` | `scripts/art/keep_weather.py` | Tarpit agents | MIT | Wind-driven scud |
| `public/assets/keep/far-wide.webp` | `scripts/art/keep_castle.py` | Tarpit agents | MIT | Rear ward and spires in wide perspective |
| `public/assets/keep/far.webp` | `scripts/art/keep_castle.py` | Tarpit agents | MIT | Rear ward and spires |
| `public/assets/keep/gate-wide.webp` | `scripts/art/keep_castle.py` | Tarpit agents | MIT | Vaulted passage, curtain wall and gun decks in wide perspective. Includes an opaque, sloped shale footing. |
| `public/assets/keep/gate.webp` | `scripts/art/keep_castle.py` | Tarpit agents | MIT | Vaulted passage, curtain wall and gun decks. Includes an opaque, sloped shale footing. |
| `public/assets/keep/glow.webp` | `scripts/art/keep_weather.py` | Tarpit agents | MIT | Torch and brazier light spill |
| `public/assets/keep/landscape.webp` | `scripts/art/keep_weather.py` | Tarpit agents | MIT | Wide crag, ravine and ruined crossing |
| `public/assets/keep/lightning-wide.webp` | `scripts/art/keep_castle.py` | Tarpit agents | MIT | Whole-model lightning exposure in wide perspective. Includes the shale footing in cold light. |
| `public/assets/keep/lightning.webp` | `scripts/art/keep_castle.py` | Tarpit agents | MIT | Whole-model lightning exposure. Includes the shale footing in cold light. |
| `public/assets/keep/mist.webp` | `scripts/art/keep_weather.py` | Tarpit agents | MIT | Road fog |
| `public/assets/keep/plinth.webp` | `scripts/art/keep_weather.py` | Tarpit agents | MIT | Marked stone tower footprint |
| `public/assets/keep/portrait.webp` | `scripts/art/keep_weather.py` | Tarpit agents | MIT | Portrait crag, ravine and gate approach |
| `public/assets/keep/rent-keep-portrait.webp` | `scripts/art/keep_castle.py` | Tarpit agents | MIT | Level 21 masonry in portrait at two source pixels per board pixel |
| `public/assets/keep/rent-keep-wide.webp` | `scripts/art/keep_castle.py` | Tarpit agents | MIT | Level 21 masonry in wide at two source pixels per board pixel |
| `public/assets/keep/rent-shadow-portrait.webp` | `scripts/art/keep_castle.py` | Tarpit agents | MIT | Level 21 portrait cast shadow at two source pixels per board pixel |
| `public/assets/keep/rent-shadow-wide.webp` | `scripts/art/keep_castle.py` | Tarpit agents | MIT | Level 21 wide cast shadow at two source pixels per board pixel |
| `public/assets/keep/road-wide.webp` | `scripts/art/keep_weather.py` | Tarpit agents | MIT | Raised wide approach, barbican and stairs |
| `public/assets/keep/siege-blockade.webp` | `scripts/art/keep_weather.py` | Tarpit agents | MIT | Stone and timber road closure |
| `public/assets/keep/siege-east-deck.webp` | `scripts/art/keep_weather.py` | Tarpit agents | MIT | Thin eastern road deck at the curtain wall |
| `public/assets/keep/siege-gates.webp` | `scripts/art/keep_castle.py` | Tarpit agents | MIT | Barbican and four gate conditions |
| `public/assets/keep/siege-portrait.webp` | `scripts/art/keep_weather.py` | Tarpit agents | MIT | Converging roads, ravine and terraced yard in portrait. Includes the graded crag, rock at the join and baked wall contact shadows. |
| `public/assets/keep/siege-wide.webp` | `scripts/art/keep_weather.py` | Tarpit agents | MIT | Converging roads, ravine and terraced yard in landscape. Includes the graded crag, rock at the join and baked wall contact shadows. |
| `public/assets/keep/sky-dawn.webp` | `scripts/art/keep_weather.py` | Tarpit agents | MIT | Cold dawn and first light |
| `public/assets/keep/sky-night.webp` | `scripts/art/keep_weather.py` | Tarpit agents | MIT | Night storm sky |
| `public/assets/keep/sky.webp` | `scripts/art/keep_weather.py` | Tarpit agents | MIT | Storm shelf and western light shafts |
| `public/assets/keep/strike-wide.webp` | `scripts/art/keep_castle.py` | Tarpit agents | MIT | Hard lightning key on the keep in landscape. Includes the shale footing in cold light. |
| `public/assets/keep/strike.webp` | `scripts/art/keep_castle.py` | Tarpit agents | MIT | Hard lightning key on the keep in portrait. Includes the shale footing in cold light. |
| `public/assets/keep/wings.webp` | `scripts/art/keep_weather.py` | Tarpit agents | MIT | Portrait scenery beyond the playable field |
| `docs/review/m51/keep-1024x768.png` | `scripts/art/m51Media.ts` | Tarpit agents | MIT | Production game capture |
| `docs/review/m51/keep-390x664.png` | `scripts/art/m51Media.ts` | Tarpit agents | MIT | Production game capture |
| `docs/review/m51/keep-390x844.png` | `scripts/art/m51Media.ts` | Tarpit agents | MIT | Production game capture |
| `docs/review/m51/keep-960x580.png` | `scripts/art/m51Media.ts` | Tarpit agents | MIT | Production game capture |
| `docs/review/m51/keep-dusk-detail.jpg` | `scripts/art/m51Media.ts` | Tarpit agents | MIT | Native-scale runtime study |
| `docs/review/m51/keep-layers.jpg` | `scripts/art/m51Media.ts` | Tarpit agents | MIT | Native-scale runtime study |
| `docs/review/m51/keep-lightning-detail.jpg` | `scripts/art/m51Media.ts` | Tarpit agents | MIT | Native-scale runtime study |
| `docs/review/m51/keep-phone.mp4` | `scripts/art/m51Media.ts` | Tarpit agents | MIT | Production game capture |
| `docs/review/m51/keep-390x664-midwave.png` | `scripts/art/m51Media.ts` | Tarpit agents | MIT | Short-phone mid-wave readability |
| `docs/review/m51/keep-phone-comparison.png` | `scripts/art/keep_review.py` | Tarpit agents | MIT | Registered first and second phone captures |
| `docs/review/m51/keep-phone-zoom.png` | `scripts/art/m51Media.ts` | Tarpit agents | MIT | Magnified phone scene |
| `docs/review/m51/keep-phone-full-vs-half.png` | `scripts/art/m51Media.ts` | Tarpit agents | MIT | Phone-size crop with full source on the left and half-size source on the right |
| `docs/review/m51/keep-loading.png` | `scripts/art/m51Media.ts` | Tarpit agents | MIT | Phone loading progress with one plate pending |
| `docs/review/m51/keep-load-failed.png` | `scripts/art/m51Media.ts` | Tarpit agents | MIT | Phone recovery screen after a blocked glow request |
| `docs/review/m51/keep-wall-defence.png` | `scripts/art/m51Media.ts` | Tarpit agents | MIT | Production game capture |
| `docs/review/m52c2a/1024x768-level-23.jpg` | `scripts/art/m52c2aMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52c2a/390x664-level-23.jpg` | `scripts/art/m52c2aMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52c2a/390x664-outer-gate-midwave.jpg` | `scripts/art/m52c2aMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52c2a/390x844-before.jpg` | `scripts/art/m52c2aMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52c2a/390x844-level-21.jpg` | `scripts/art/m52c2aMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52c2a/390x844-level-22.jpg` | `scripts/art/m52c2aMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52c2a/390x844-level-23.jpg` | `scripts/art/m52c2aMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52c2a/390x844-level-24.jpg` | `scripts/art/m52c2aMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52c2a/390x844-level-25.jpg` | `scripts/art/m52c2aMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52c2a/390x844-lightning.jpg` | `scripts/art/m52c2aMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52c2a/390x844-outer-gate-midwave.jpg` | `scripts/art/m52c2aMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52c2a/960x580-level-23.jpg` | `scripts/art/m52c2aMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52c2a/gate-cracked.jpg` | `scripts/art/m52c2aMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52c2a/gate-open.jpg` | `scripts/art/m52c2aMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52c2a/gate-sound.jpg` | `scripts/art/m52c2aMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52c2a/gate-splintered.jpg` | `scripts/art/m52c2aMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52c2a/level-23-phone.mp4` | `scripts/art/m52c2aMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `public/assets/act3/siege-actors.webp` | `scripts/art/siege_actors.py` | Tarpit agents | MIT | Bedroom windows, wall sites and dawn carriage |
| `public/assets/keep/siege-barbican-half.webp` | `scripts/art/keep_castle.py` | Tarpit agents | MIT | Half-size joined barbican and its four damage conditions |
| `public/assets/keep/siege-barbican.webp` | `scripts/art/keep_castle.py` | Tarpit agents | MIT | Joined barbican and its four damage conditions |
| `public/assets/keep/siege-machines-half.webp` | `scripts/art/siege_machines.py` | Tarpit agents | MIT | Half-size notice ram and shell, repair crew and falling timber |
| `public/assets/keep/siege-machines.webp` | `scripts/art/siege_machines.py` | Tarpit agents | MIT | Notice ram and shell, repair crew and falling timber |
| `docs/review/m52c2b/390x664-gate-crowd-dawn.jpg` | `scripts/art/m52c2bMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52c2b/390x664-gate-crowd-dusk.jpg` | `scripts/art/m52c2bMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52c2b/390x664-gate-crowd-night.jpg` | `scripts/art/m52c2bMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52c2b/390x844-barbican-and-toll-troll.jpg` | `scripts/art/m52c2bMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52c2b/390x844-ending.jpg` | `scripts/art/m52c2bMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52c2b/390x844-gate-crowd-dawn.jpg` | `scripts/art/m52c2bMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52c2b/390x844-gate-crowd-dusk.jpg` | `scripts/art/m52c2bMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52c2b/390x844-gate-crowd-night.jpg` | `scripts/art/m52c2bMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52c2b/390x844-gate-falling.jpg` | `scripts/art/m52c2bMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52c2b/390x844-gate-repair.jpg` | `scripts/art/m52c2bMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52c2b/390x844-gate-shudder.jpg` | `scripts/art/m52c2bMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52c2b/390x844-last-stand.jpg` | `scripts/art/m52c2bMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52c2b/390x844-notice-shell.jpg` | `scripts/art/m52c2bMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52c2b/390x844-quartering-before.jpg` | `scripts/art/m52c2bMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52c2b/390x844-quartering-departing.jpg` | `scripts/art/m52c2bMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52c2b/390x844-quartering-paid.jpg` | `scripts/art/m52c2bMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52c2b/390x844-ram-arriving.jpg` | `scripts/art/m52c2bMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52c2b/390x844-ram-at-gate.jpg` | `scripts/art/m52c2bMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52c2b/390x844-ram-feathered.jpg` | `scripts/art/m52c2bMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52c2b/390x844-royal-survey.jpg` | `scripts/art/m52c2bMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52c2b/390x844-window-lit.jpg` | `scripts/art/m52c2bMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52c2b/390x844-window-mid-shake.jpg` | `scripts/art/m52c2bMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52c2b/390x844-window-spent.jpg` | `scripts/art/m52c2bMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52c2b/960x580-ending.jpg` | `scripts/art/m52c2bMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52c2b/ram-and-the-king.mp4` | `scripts/art/m52c2bMedia.ts` | Tarpit agents | MIT | Production siege recording |
| `docs/review/m52c2b/window-on-the-gate-crowd.mp4` | `scripts/art/m52c2bMedia.ts` | Tarpit agents | MIT | Production siege recording |
| `public/assets/act3/keep-thumbnails.webp` | `scripts/art/keep_thumbnails.py` | Tarpit agents | MIT | Painted Old Keep card thumbnails |
| `public/assets/act3/siege-ending-portrait.webp` | `scripts/art/siege_actors.py` | Tarpit agents | MIT | Portrait dawn road for the carriage ending |
| `docs/review/m52d/390x844-card-21.jpg` | `scripts/art/m52c2bMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52d/390x844-card-22.jpg` | `scripts/art/m52c2bMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52d/390x844-card-23.jpg` | `scripts/art/m52c2bMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52d/390x844-card-24.jpg` | `scripts/art/m52c2bMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52d/390x844-card-25.jpg` | `scripts/art/m52c2bMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52d/390x844-ending.jpg` | `scripts/art/m52c2bMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52d/390x844-gate-crowd-dawn.jpg` | `scripts/art/m52c2bMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52d/390x844-gate-crowd-dusk.jpg` | `scripts/art/m52c2bMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52d/390x844-gate-crowd-night.jpg` | `scripts/art/m52c2bMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `docs/review/m52d/960x580-ending.jpg` | `scripts/art/m52c2bMedia.ts` | Tarpit agents | MIT | Production siege capture |
| `assets/art-painted/sharp/arrow-2x.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Trimmed Lifted pose for the optional Painted roster |
| `assets/art-painted/sharp/arrow-3x-moon.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Moonlit Lifted pose for the optional Old Keep roster |
| `assets/art-painted/sharp/arrow-3x.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Trimmed Lifted pose for the optional Painted roster |
| `assets/art-painted/sharp/cannon-2x.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Trimmed Lifted pose for the optional Painted roster |
| `assets/art-painted/sharp/cannon-3x-moon.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Moonlit Lifted pose for the optional Old Keep roster |
| `assets/art-painted/sharp/cannon-3x.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Trimmed Lifted pose for the optional Painted roster |
| `assets/art-painted/sharp/cannonball-2x.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Trimmed Lifted pose for the optional Painted roster |
| `assets/art-painted/sharp/cannonball-3x-moon.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Moonlit Lifted pose for the optional Old Keep roster |
| `assets/art-painted/sharp/cannonball-3x.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Trimmed Lifted pose for the optional Painted roster |
| `assets/art-painted/sharp/fire-pot-2x.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Trimmed Lifted pose for the optional Painted roster |
| `assets/art-painted/sharp/fire-pot-3x-moon.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Moonlit Lifted pose for the optional Old Keep roster |
| `assets/art-painted/sharp/fire-pot-3x.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Trimmed Lifted pose for the optional Painted roster |
| `assets/art-painted/sharp/flame-2x.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Trimmed Lifted pose for the optional Painted roster |
| `assets/art-painted/sharp/flame-3x-moon.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Moonlit Lifted pose for the optional Old Keep roster |
| `assets/art-painted/sharp/flame-3x.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Trimmed Lifted pose for the optional Painted roster |
| `assets/art-painted/sharp/gate-effects-half.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Keep repair and debris frames extracted from the half atlas |
| `assets/art-painted/sharp/gate-effects.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Keep repair and debris frames extracted from the full atlas |
| `assets/art-painted/sharp/goblin-2x.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Trimmed Lifted pose for the optional Painted roster |
| `assets/art-painted/sharp/goblin-4x-moon.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Moonlit Lifted pose for the optional Old Keep roster |
| `assets/art-painted/sharp/goblin-4x.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Trimmed Lifted pose for the optional Painted roster |
| `assets/art-painted/sharp/grumblefoot-2x.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Trimmed Lifted pose for the optional Painted roster |
| `assets/art-painted/sharp/grumblefoot-4x-moon.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Moonlit Lifted pose for the optional Old Keep roster |
| `assets/art-painted/sharp/grumblefoot-4x.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Trimmed Lifted pose for the optional Painted roster |
| `assets/art-painted/sharp/grumblemaw-2x.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Trimmed Lifted pose for the optional Painted roster |
| `assets/art-painted/sharp/grumblemaw-3.25x-moon.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Moonlit Lifted pose for the optional Old Keep roster |
| `assets/art-painted/sharp/grumblemaw-3.25x.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Trimmed Lifted pose for the optional Painted roster |
| `assets/art-painted/sharp/guard-2x.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Trimmed Lifted Guard poses for ordinary fields |
| `assets/art-painted/sharp/guard-4x-moon.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Moonlit Lifted pose for the optional Old Keep roster |
| `assets/art-painted/sharp/guard-4x.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Trimmed Lifted pose for the optional Painted roster |
| `assets/art-painted/sharp/harpy-2x.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Trimmed Lifted pose for the optional Painted roster |
| `assets/art-painted/sharp/harpy-3x-moon.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Moonlit Lifted pose for the optional Old Keep roster |
| `assets/art-painted/sharp/harpy-3x.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Trimmed Lifted pose for the optional Painted roster |
| `assets/art-painted/sharp/harpy-shadow-2x.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Trimmed Lifted pose for the optional Painted roster |
| `assets/art-painted/sharp/layout.json` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Trimmed frames, original logical bodies and pivots |
| `assets/art-painted/sharp/longbow-2x.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Trimmed Lifted pose for the optional Painted roster |
| `assets/art-painted/sharp/longbow-3x-moon.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Moonlit Lifted pose for the optional Old Keep roster |
| `assets/art-painted/sharp/longbow-3x.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Trimmed Lifted pose for the optional Painted roster |
| `assets/art-painted/sharp/mortar-2x.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Trimmed Lifted pose for the optional Painted roster |
| `assets/art-painted/sharp/mortar-3x-moon.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Moonlit Lifted pose for the optional Old Keep roster |
| `assets/art-painted/sharp/mortar-3x.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Trimmed Lifted pose for the optional Painted roster |
| `assets/art-painted/sharp/mortar-shell-2x.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Trimmed Lifted pose for the optional Painted roster |
| `assets/art-painted/sharp/mortar-shell-3x-moon.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Moonlit Lifted pose for the optional Old Keep roster |
| `assets/art-painted/sharp/mortar-shell-3x.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Trimmed Lifted pose for the optional Painted roster |
| `assets/art-painted/sharp/musketeer-2x.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Trimmed Lifted pose for the optional Painted roster |
| `assets/art-painted/sharp/musketeer-3x-moon.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Moonlit Lifted pose for the optional Old Keep roster |
| `assets/art-painted/sharp/musketeer-3x.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Trimmed Lifted pose for the optional Painted roster |
| `assets/art-painted/sharp/notice-keep.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Lifted Keep mortar notice with a 120 × 80 logical source cell |
| `assets/art-painted/sharp/ram-keep.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Four Lifted ram poses with 360 × 240 logical source cells |
| `assets/art-painted/sharp/scenery.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Scenery-only extraction from the shipped 2× pack |
| `assets/art-painted/sharp/shieldbearer-2x.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Trimmed Lifted pose for the optional Painted roster |
| `assets/art-painted/sharp/shieldbearer-4x-moon.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Moonlit Lifted pose for the optional Old Keep roster |
| `assets/art-painted/sharp/shieldbearer-4x.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Trimmed Lifted pose for the optional Painted roster |
| `assets/art-painted/sharp/tar-glob-2x.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Trimmed Lifted pose for the optional Painted roster |
| `assets/art-painted/sharp/tar-glob-3x-moon.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Moonlit Lifted pose for the optional Old Keep roster |
| `assets/art-painted/sharp/tar-glob-3x.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Trimmed Lifted pose for the optional Painted roster |
| `assets/art-painted/sharp/tar-pit-2x.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Trimmed Lifted pose for the optional Painted roster |
| `assets/art-painted/sharp/tar-pit-3x-moon.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Moonlit Lifted pose for the optional Old Keep roster |
| `assets/art-painted/sharp/tar-pit-3x.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Trimmed Lifted pose for the optional Painted roster |
| `assets/art-painted/sharp/tower-icons.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Lifted southeast portraits for locked towers and the Keep |
| `assets/art-painted/sharp/troll-2x.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Trimmed Lifted pose for the optional Painted roster |
| `assets/art-painted/sharp/troll-4x-moon.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Moonlit Lifted pose for the optional Old Keep roster |
| `assets/art-painted/sharp/troll-4x.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Trimmed Lifted pose for the optional Painted roster |
| `assets/art-painted/sharp/wolf-2x.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Trimmed Lifted pose for the optional Painted roster |
| `assets/art-painted/sharp/wolf-4x-moon.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Moonlit Lifted pose for the optional Old Keep roster |
| `assets/art-painted/sharp/wolf-4x.webp` | `scripts/art/m56-pieces.py` | Tarpit agents | MIT | Trimmed Lifted pose for the optional Painted roster |
| `docs/review/m56/dusk-road-390x656.webp` | `scripts/art/m56-sheets.py` | Tarpit agents | MIT | Milestone 56 phone comparison |
| `docs/review/m56/grass-day-390x656.webp` | `scripts/art/m56-sheets.py` | Tarpit agents | MIT | Milestone 56 phone comparison |
| `docs/review/m56/mid-wave-390x656.webp` | `scripts/art/m56-sheets.py` | Tarpit agents | MIT | Milestone 56 phone comparison |
| `docs/review/m56/mid-wave-390x844.webp` | `scripts/art/m56-sheets.py` | Tarpit agents | MIT | Milestone 56 phone comparison |
| `docs/review/m56/old-keep-390x656.webp` | `scripts/art/m56-sheets.py` | Tarpit agents | MIT | Milestone 56 phone comparison |
| `docs/review/m56/old-keep-390x844.webp` | `scripts/art/m56-sheets.py` | Tarpit agents | MIT | Milestone 56 phone comparison |
| `docs/review/m56/piece-ram.png` | `scripts/art/m56-sheets.py` | Tarpit agents | MIT | Milestone 56 phone comparison |
| `docs/review/m56/pieces-bosses.png` | `scripts/art/m56-sheets.py` | Tarpit agents | MIT | Milestone 56 phone comparison |
| `docs/review/m56/pieces-enemies.png` | `scripts/art/m56-sheets.py` | Tarpit agents | MIT | Milestone 56 phone comparison |
| `docs/review/m56/pieces-guards.png` | `scripts/art/m56-sheets.py` | Tarpit agents | MIT | Milestone 56 phone comparison |
| `docs/review/m56/pieces-shots.png` | `scripts/art/m56-sheets.py` | Tarpit agents | MIT | Milestone 56 phone comparison |
| `docs/review/m56/pieces-towers.png` | `scripts/art/m56-sheets.py` | Tarpit agents | MIT | Milestone 56 phone comparison |
| `docs/review/m56/portraits-390x656.webp` | `scripts/art/m56-sheets.py` | Tarpit agents | MIT | Milestone 56 phone comparison |
| `assets/art-3d/longbow-archer.glb` | `scripts/art/m61b_archer.py` | Tarpit agents | MIT | Rigged Longbow archer in the bolder style chosen on 2026-12-06 (bolder masses, a thicker bow and arrow, brighter trim), on the milestone 60 skeleton and clips; built by script in Blender and exported as glTF |
| `assets/art-3d/musketeer.glb` | `scripts/art/m63_musketeer.py` | Tarpit agents | MIT | Milestone 63: the rigged Musketeer in the archer's style (wide hat with a plume, blue coat, a thick musket), its stand and its musket ball, with clips to shoulder, fire and reload; built by script in Blender and exported as glTF |
| `assets/art-3d/crew.glb` | `scripts/art/m63_crew.py` | Tarpit agents | MIT | Milestone 63: the rigged Gunner in the archer's style (brass helmet, crimson coat, cream apron, a linstock) who works the Cannon and the Mortar, with clips to stand, fire and cheer; built by script in Blender and exported as glTF |
| `assets/art-3d/guard.glb` | `scripts/art/m63_guard.py` | Tarpit agents | MIT | Milestone 63: the rigged Guard in the archer's style (steel helmet with a scarlet crest, blue surcoat, round shield and spear) with clips to stand, strike, fall and stand down, and the Barricade whole and broken; built by script in Blender and exported as glTF |
| `assets/art-3d/wolf.glb` | `scripts/art/m63_wolf.py` | Tarpit agents | MIT | Milestone 63: the rigged Wolf (silver-white coat, a charcoal spine stripe, a white ruff, a scarlet rag) with run, hit and fall clips; built by script in Blender and exported as glTF |
| `assets/art-3d/troll.glb` | `scripts/art/m63_troll.py` | Tarpit agents | MIT | Milestone 63: the rigged Troll (teal hide, tusks, a banded club) with walk, hit and fall clips; built by script in Blender and exported as glTF |
| `assets/art-3d/shieldbearer.glb` | `scripts/art/m63_shieldbearer.py` | Tarpit agents | MIT | Milestone 63: the rigged Shieldbearer (spiked helmet, a tall red and cream shield, a mace) with walk, hit and fall clips; built by script in Blender and exported as glTF |
| `assets/art-3d/harpy.glb` | `scripts/art/m63_harpy.py` | Tarpit agents | MIT | Milestone 63: the rigged Harpy (purple wings edged in pink and cream, a scarlet crest) with fly, hit and fall clips; built by script in Blender and exported as glTF |
| `assets/art-3d/grumblefoot.glb` | `scripts/art/m63_grumblefoot.py` | Tarpit agents | MIT | Milestone 63: the rigged Assessor Grumblefoot (plum coat, powdered wig, horns, a ledger) with walk, hit and fall clips; built by script in Blender and exported as glTF |
| `assets/art-3d/grumblemaw.glb` | `scripts/art/m63_grumblemaw.py` | Tarpit agents | MIT | Milestone 63: the rigged King Grumblemaw (violet hide, a jaw for a chest, gold crown, scarlet cape, a sceptre) with walk, hit and fall clips; built by script in Blender and exported as glTF |
| `assets/art-3d/town.glb` | `scripts/art/m63_town.py` | Tarpit agents | MIT | Milestone 63: the town's flag pole, its flag and the King's banner, a coin sack, a heap of damage and a rigged villager with idle, cheer and cower clips; built by script in Blender and exported as glTF |
| `assets/art-3d/stoker.glb` | `scripts/art/m63_stoker.py` | Tarpit agents | MIT | Milestone 63: the rigged Stoker (teal head-cloth, leather apron, a long stoking ladle) who works the Tar Pit and the Fire Pot, with clips to stand and to heave; built by script in Blender and exported as glTF |
| `assets/art-3d/tower-guns.glb` | `scripts/art/m61b_guns.py` | Tarpit agents | MIT | Milestone 61b: the Cannon and Mortar machines with their ball and shell, built by script in Blender and exported as glTF |
| `assets/art-3d/tower-pots.glb` | `scripts/art/m61b_pots.py` | Tarpit agents | MIT | Milestone 61b: the Tar Pit and Fire Pot machines, the tar glob, the flame and the upgrade marks, built by script in Blender and exported as glTF |
| `assets/art-3d/goblin.glb` | `scripts/art/m63_goblin.py` | Tarpit agents | MIT | Milestone 63: the rigged Goblin remade in the bolder style (bigger head and ears, plum jerkin, a loot sack and a cleaver) with walk, hit and fall clips; built by script in Blender and exported as glTF. The first spike's script is `scripts/art/m60_goblin.py` |
| `assets/art-3d/meadow-kit.glb` | `scripts/art/m60_meadow_kit.py` | Tarpit agents | MIT | Milestone 60 spike: Meadow trees, cave and town from the existing Blender builders, exported as glTF |
| `assets/art-3d/riverbend-kit.glb` | `scripts/art/m62_riverbend_kit.py` | Tarpit agents | MIT | Milestone 62: Riverbend's trees, cave and town from the existing Blender builders, with a willow, reeds, bank stones, lilies and a plank bridge made the same way, exported as glTF |
| `assets/art-3d/switchback-kit.glb` | `scripts/art/m62_switchback_kit.py` | Tarpit agents | MIT | Milestone 62: Switchback's trees, cave and town from the existing Blender builders, with a pine, gorse, a boulder, an outcrop, a crag and a cairn made the same way, exported as glTF |
| `assets/art-3d/pass-kit.glb` | `scripts/art/m70_pass_kit.py` | Tarpit agents | MIT | Milestone 70: the Mountain Pass's snow-capped granite, far peaks, scree, the drop's lip, shore stones, alpine pines, a juniper, a cairn and a waymark made the same way, with the cave and the town recoloured for the mountains, exported as glTF |
| `assets/art-3d/citadel-kit.glb` | `scripts/art/c5_citadel_art.py` (with `scripts/art/citadel/`) | Tarpit agents | MIT | Citadel step C5: the citadel's shared kit (walls, drums, bastions, the gatehouse, stairs, braziers, camp pieces) made in Blender by round five's builders, with the Mountain Pass pieces tier one places copied from `pass-kit.glb` and two of its backdrop peaks, exported as glTF |
| `assets/art-3d/citadel-t1.glb` | `scripts/art/c5_citadel_art.py` (with `scripts/art/citadel/`) | Tarpit agents | MIT | Citadel step C5: tier one's own ground, terraces, plateau, ravine and bridge, the rough tiers behind it, and where each kit piece stands, exported as glTF |
