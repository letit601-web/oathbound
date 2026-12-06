# OATHBOUND — Chapter 01 asset credits

This prototype uses real assets downloaded from the user's selected GitHub collection. Character cards (Liu Bei, Guan Yu, Zhang Fei, Lu Zhi, Gongsun Zan, Zhang Jiao, Zhang Bao, Zhang Liang, Yellow Turban elite) were drawn as original SVG busts for this game by `create_assets.py` and are not taken from any external game.
https://github.com/mizael107/2d-assets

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
