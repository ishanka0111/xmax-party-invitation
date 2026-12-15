# Rebuilding the real-looking people (people/models/*.glb)

Made in Blender 5.3 with MPFB 2 (MakeHuman plugin) and the CC0 asset packs `makehuman_system_assets` + `shirts01`;
animations from Quaternius "Universal Animation Library" (CC0, free Standard version). All assets are CC0.

The scripts are sent to a running Blender through the "MCP for Blender" add-on (localhost:9876):

    powershell -File bl.ps1 <script.py>

Order (paths inside the scripts point at the original download/scratch folders: fix them first):

1. `crew.py` builds all 17 men from `chars.json` (build, age, top, colour, optional `skin` = an MPFB skin, e.g. Shamendra: `young_asian_male`, fair) on MPFB's `game_engine` rig
   (same bone names as the Quaternius clips). Then `jeans.py` (darker denim) and `tops.py` (T-shirt colour
   from texture area, no logo).
2. `reimp.py` imports UAL1_Standard.glb, `retarget.py` (TARGET = "BOSS.rig") bakes the MP_* clips onto BOSS
   (direction fix only on arms/legs; spine copies the world rotation change).
3. `export.py` turns the materials into simple glTF ones (tints baked into 1024 px pictures), applies the
   clothes masks + body shape, and writes Draco GLBs (WebP pictures). BOSS goes with the clips (`reexp.py`),
   the others without: the page shares BOSS's clips by bone name.

4. Beards + specs: `beards.py` (helpers + specs built from the eye positions), `beards2.py` (Quaternius CC0 beard snapped
   onto each face, thickness full 100% / trim 60% / short 40%), `beards3.py` (thinner beard pictures), `pack.py`
   (pack edited pictures so the exporter uses them), then `exp2.py` re-exports all 17 without changing materials.
   The page darkens beard materials itself (`attachReal`).

5. `extras.py` builds + exports the extras: the sleepers Sanduni + Shanada (`sanduni.glb`, `shanada.glb`), one per washroom and
   the Trio (`extra-*.glb`). The Mic Tysons are Dineth + Eranga from the crew (the page adds the mic).
   The first ladies (dress code: red / black blouse, black skirt, `female_elegantsuit01`) are here.
6. `chanaka.py` builds + exports Chanaka, the DJ (fedora): the T-shirt loses its sleeves (arm-cut, denim picture) and
   the left forearm gets a tattoo, built as ink-shaped skin (a fine copy of the forearm skin with its own bone weights;
   MPFB keeps the body shape in shape keys, so the copy takes the mixed shape, not the bare basis).

Still to do: AirPods, watch, necklace, ring (too small to see); the named ladies.
