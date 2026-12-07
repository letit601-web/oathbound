# OATHBOUND — asset credits (Chapter 01 탁군 평야 · Chapter 02 광종성 · Chapter 03 호뢰관)

All art in this prototype comes from the user's selected GitHub collection (`https://github.com/mizael107/2d-assets`) or was generated for this game.

**Unit sprites are now original pixel art** drawn by `pixel_units.py` (40×48, scaled 6×) so the weapon reads at a glance: sword-and-shield infantry, mounted cavalry with a horse in profile, long spearmen, bow archers, healers with a staff, crowned warlords with greatswords and Yellow Turban axemen. Kenney's **Medieval RTS** sprites are still used for scenery (trees, rocks, reeds, barracks, command post) and the Tiny Town tiles for the castle floor/gate. Chapter 01's plains map is painted by the same script (`upgrade_assets.py --chapter=ch1`) with grass, a forked dirt trail and the rebel camp's tents, wagon, barrels, banners and campfire. The SVG busts from `create_assets.py` remain only as offline fallbacks when a PNG fails to load.

## Original pixel unit art (`pixel_units.py`)
- Drawn for this project, no external character art. Palette harmonised with the Kenney packs below.
- Exports `assets/units/<unit>.png` (128×160 card) and `assets/units/token_<unit>.png` (240×288 map token).

## Medieval RTS — Kenney
- Collection folder: https://github.com/mizael107/2d-assets/tree/main/fantasy/medieval-rts
- Original creator page: https://kenney.nl/assets/medieval-rts
- Files kept in `medieval/`: tiled sheet (`medieval_tilesheet.png`), sprite sheet + xml (`medievalRTS_spritesheet.png`), unit crops (`medieval/units/*.png`), environment props (`medieval/environment/*.png`), camp structures (`medieval/structures/*.png`)
- License: CC0 1.0 (`medieval/LICENSE-Kenney-Medieval-RTS.txt`)
- Used for: forest pines, rocks, reeds/shrubs, barracks and command post inside the castle (unit sprites were replaced by the original pixel art above).
- Modifications: unit sprites were cropped to their alpha bounds and scaled 5–6× (NEAREST) into card art (`assets/units/*.png`) and map tokens (`assets/units/token_*.png`); props were resized and composed into `plains-map.png` by `upgrade_assets.py`.

## Tiny Town — Kenney
- Collection folder: https://github.com/mizael107/2d-assets/tree/main/fantasy/tiny-town
- Original creator page: https://kenney.nl/assets/tiny-town
- Repo copy: `tiles/tiny-town.png` (see `tiles/SOURCE-Tiny-Town.md`)
- License: CC0 1.0 (`tiles/LICENSE-Tiny-Town.txt`)
- Used for: castle-yard flagstone and gate tiles (`assets/medieval/tile_stone.png`, `tile_gate.png`, `tile_gate_arch.png`) composed at 4× into the 64 px map grid.
- Modifications: 16×16 tiles upscaled with NEAREST and muted in colour.

## Camp props — OpenGameArt (CC0)
- Tent / Caravan / Wooden barrel, used for the Yellow Turban camp inside the castle (`assets/props/`).
- Repository folders: `fantasy/oga-tent`, `fantasy/oga-tent-green`, `fantasy/oga-caravan`, `fantasy/oga-wooden-barrel`

## Generated art
`upgrade_assets.py` (chapters 1–2) and `build_hulao.py` (chapter 3, Hulao Gate) paint the meadow, dirt trail, moat ripples, wall crenellations, mountain ridges, gate arch and towers, banners, campfires and light blooms procedurally. The chapter 3 battlefield combines those procedural passes with the same Kenney Medieval RTS / Tiny Town / OpenGameArt CC0 props listed above; no third-party character art is used. The SVG busts in `assets/portraits/` were drawn for this project by `create_assets.py` and are only used as `<img onerror>` fallbacks now.

CC0 reference: https://creativecommons.org/publicdomain/zero/1.0/

## Tiny Town — Kenney
- Collection folder: https://github.com/mizael107/2d-assets/tree/main/fantasy/tiny-town
- Original creator page: https://kenney.nl/assets/tiny-town
- Original atlas: https://raw.githubusercontent.com/mizael107/2d-assets/main/fantasy/tiny-town/Tilemap/tilemap_packed.png
- Downloaded original atlas: `tiles/tiny-town.png`
- Repository source record: `tiles/SOURCE-Tiny-Town.md`
- Included license: `tiles/LICENSE-Tiny-Town.txt`
- License: CC0 1.0. CC0 marking was also checked on Kenney's original page on 2026-12-05.
- Used for grass, bushes, trees, flowers, mushrooms, scrub, and woodland dressing.
- Modifications: muted color palette (`tiles/tiny-town-muted.png`), cropping and tile arrangement into `plains-map.png` (chapter 02 Guangzong: moat, castle walls, gate and the Yellow Turban yard).

## 16x16 tileset: water, grass and sand — Demetrius
- Collection folder: https://github.com/mizael107/2d-assets/tree/main/fantasy/oga-16x16-tileset-water-grass-and-sand
- Original creator / license page: https://opengameart.org/content/16x16-tileset-water-grass-and-sand
- Repository source record: `references/oga-16x16-tileset-water-grass-and-sand_SOURCE.md`
- Downloaded original atlas: `references/oga-16x16-tileset-water-grass-and-sand_voda_pesok_trava_revision_2.png`
- License: CC0. Author name and CC0 marking were checked on the original OpenGameArt page on 2026-12-05.
- Used as a muted grass/tile reference for the meadow base (no water is drawn in chapter 01).
- Modifications: cropped one 16×16 tile and recolored it into lower-contrast greens (`tiles/sea.png`, kept as a spare tile).

CC0 reference: https://creativecommons.org/publicdomain/zero/1.0/

## Original prototype artwork
The meadow layout, dirt trail, camp trample patches, campfire, prop placement, vector character portraits, crest, and interface icon drawings were created specifically for this prototype. They are not illustrations or sprites taken from Fire Emblem or Triangle Strategy.

## Bandit camp props — OpenGameArt (CC0)
- Collection folders: https://github.com/mizael107/2d-assets/tree/main/fantasy/oga-tent , https://github.com/mizael107/2d-assets/tree/main/fantasy/oga-caravan , https://github.com/mizael107/2d-assets/tree/main/fantasy/oga-wooden-barrel
- Downloaded sources: `props/bandit-tent.png`, `props/bandit-tent-blue.png`, `props/bandit-wagon.png`, `props/bandit-barrel.png` (records in `props/SOURCE.md`)
- License: CC0 1.0. Recolored to the muted map palette and scaled for the camp at the north-east rise.

`create_assets.py` documents how the downloaded tile atlases are transformed and assembled. Reference previews are retained under `assets/references` for provenance; they are not used as substitute gameplay assets.
