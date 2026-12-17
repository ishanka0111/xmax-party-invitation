# Rebuilding the real-looking people (people/models/*.glb)

Made in Blender 5.3 with MPFB 2 (MakeHuman plugin) and the CC0 asset packs `makehuman_system_assets` + `shirts01`;
animations from Quaternius "Universal Animation Library" (CC0, free Standard version). All assets are CC0.

The scripts are sent to a running Blender through the "MCP for Blender" add-on (localhost:9876):

    powershell -File bl.ps1 <script.py>

Order (paths inside the scripts point at the original download/scratch folders: fix them first):

1. `crew.py` builds the first 17 men from `chars.json` (build, age, top, colour, optional `skin` = an MPFB skin, e.g. Shamendra: `young_asian_male`, fair) on MPFB's `game_engine` rig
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

5. `extras.py` builds + exports the anonymous extras: one per washroom and
   the Trio (`extra-*.glb`). The Mic Tysons are Dineth + Eranga from the crew (the page adds the mic).
   The first ladies (dress code: red / black blouse, black skirt, `female_elegantsuit01`) are here.
6. `chanaka.py` builds + exports Chanaka, the DJ (fedora): the T-shirt loses its sleeves (arm-cut, denim picture) and
   the left forearm gets a tattoo, built as ink-shaped skin (a fine copy of the forearm skin with its own bone weights;
   MPFB keeps the body shape in shape keys, so the copy takes the mixed shape, not the bare basis).

Still to do: AirPods, watch, necklace, ring (too small to see).

## The rest of the team (16 people, added 15 Dec from the labeled team photo): done

`team.py` builds one person per run (set `NAME` / `X` at the top): the 12 men at the end of `chars.json` with `make`
from `crew.py` (+ the `jeans.py` / `tops.py` steps for that one only; hair: Ishanka + Nomina `short01`, Janak `short04`,
the rest `short02`), the 4 ladies from `ladies.json` with `woman` from `extras.py` (Bonani's bun: MPFB has no bun, so
`ponytail01`). Beards (`BEARD` in `team.py`) and specs (Thiwanka, Shanada, Imandi) come from `beards.py`, then it exports
`<name>.glb` (~0.5 MB). Chanaka is the DJ (`chanaka.py`) and got his full beard afterwards (`beard('Chanaka','full')`,
re-exported like `exp2.py`). Sanduni + Shanada are the sleepers (the page loads them as extras by name); the others are
in `REAL_MODELS` in `map/map.js`.

The 8 from the first crew who got new looks on 15 Dec (Thusitha, Varuna, Sanjula, Suraj, Dineth, Anurudda, Deshika, Kalana:
shirts, beards, specs; `chars.json` updated) were rebuilt with `team.py` too, after taking their old `.rig` out of the scene.

## The people studio: checking and changing looks (16 Dec)

`people/studio.html` (run `tools/serve.ps1`, open http://localhost:8765/people/studio.html) shows each person's model, one
at a time (←/→ = next), with a height ruler (5'5", 5'8", 5'10", 6'; the gold line is the wanted height) and the look options:
height, body size (slim / mid / fat), skin (fair / wheat / brown / dark, the Sri Lankan tones, same names as characters.js), hair, beard (full / half / no beard), specs, watch
(watch / smart watch / no watch), earbuds, cap (no cap / cap / hat), top (men: shirt / t-shirt; ladies: frock / blouse),
sleeves, colour, and a note. The model's real height is measured on load; a model more than 3 cm off gets its measured
height as the "built" value, so it shows up for a rebuild. Red dot = the wanted look differs from the built one.
"Save" writes `people/blender/looks.json` (`built` = how the models are, `want` = how they should be).

Then, with Blender open (crew scene + MCP add-on): `powershell -File people\blender\looks.ps1` rebuilds everyone marked
(or `looks.ps1 Varuna Navoda`), with `looks.py`: MPFB body fitted to the wanted height (secant steps on MPFB's height,
±4 mm), skin + face mix, hair asset, clothes (`make` / `woman`), beard + specs (`beards.py`), and the small things made
in Blender: watch / smart watch on the left wrist, earbuds, a cap; the hat is MPFB's fedora. A look that was not changed
keeps the person's old recipe. It exports `<name>.glb` and sets `built` = `want` in looks.json. Not done here: BOSS (carries
the shared clips) and Chanaka (`chanaka.py`); ladies' sleeves; a frock is the blouse + skirt in one colour.
Hair: short = short02, mid short = short04, curly mid short / curly mid long = afro01, mid long = bob01, long = long01,
curly long = braid01, ponytail = ponytail01 (ladies), full bald = none. Under a cap, long hair becomes short02.
Skins (16 Dec, renamed from ebony / tan / blonde: blonde was a European skin): dark = MPFB african; brown, wheat and fair =
MPFB asian brought to one mean colour per tone (`TONE` / `toned` in looks.py), so a tone looks the same at any age
(MPFB's middleage asian male picture is far darker and more orange than the young one). The exporter takes each
person's own skin picture (MPFB's skin node group is shared, so its picture can be
someone else's). `looks.ps1 -Force -Names A,B` rebuilds people even when they match, everything from the saved look.
BOSS is rebuilt by looks.py like everyone else since 16 Dec (face from his photo): the MP_* clips get a fake user while his
old rig goes and are exported with him (`export(NAME, NAME == 'BOSS')`), but that export loses the motion (the 16 Dec
rebuild gave 10 clips with no moving bones). So the map and the studio take the clips from `people/models/clips.glb` (a
bare skeleton + the 10 clips, cut from the last good boss.glb at commit 14989bb); boss.glb's own clips are not used. Chanaka's skin is
swapped in place (fair, the young asian picture).

### Face shape from a photo (studio "Face photo" → "Match face")
The studio finds 478 face points with MediaPipe Face Landmarker (loaded from jsDelivr + Google's model file, runs in the
browser; the photo is never uploaded or saved, only the numbers). It takes 13 ratios (face width, jaw, chin width / length,
forehead, nose width / length, mouth width, lips, eye size / opening, brow height) from the photo and from the model's own
face (rendered front-on in the studio, rest pose), and moves one face control per ratio (`want.face`, -1..1). `looks.py`
turns them into MPFB targets on the new body right after it is made (`<axis>-incr` / `-decr`, `jaw` = head-square /
head-invertedtriangular, eyes on both l- and r-), before the rig, clothes, hair and beard are fitted. Rebuild, then Match
face again: each round gets closer. Only with the person's OK.
Group photo: "👥 Group photo" loads one photo of many people; the studio looks for faces in the whole photo and in
overlapping pieces (so small faces are found too) and frames them; click a person's face to give it to the person shown
(a click on a missed face tries a few sizes around the click). The cut-out face is then used like a single photo.
Checked on a lineup render: the same face against its own model comes out near zero, except the chin under a beard.

### The look from the photo ("Match face + look")
The same photo also gives the look (MediaPipe's multiclass selfie segmenter labels hair, face skin, body skin, clothes and
accessories; the face points say where to look). Guesses only, shown under the photo with the measure behind each; Match
sets the chips, which can be changed after: skin (against the photo's highlights), beard (hair-coloured, dark or grey
pixels on the chin, jaw sides and moustache), hair length (curly kept as chosen), cap (then the hair is not guessed),
specs, and with the body in the photo the top colour, sleeves and body size (chest width in face widths). Height can't be
read from a photo. The cut-off points are `LOOK` in studio.html. Renders read lighter skin than real photos.

## T-Aunty (17 Dec)
`aunty.py` builds and exports her alone: `blender.exe -b --python people/blender/aunty.py [-- preview.png]`. Not in the studio or looks.json.
The long skirt (rings round the legs, weighted to the thighs and calves) and the bun are made in the script; MPFB has neither.

## Building without the open Blender (16 Dec)
The 15 people added on 16 Dec were built in a background Blender in ~10 s each: `blender.exe -b <crew scene>.blend --python build.py -- Name ...`,
where `build.py` runs `looks.py` with `NAME` set for each name (a new lady needs an entry in `ladies.json` first). The scene is only read, not saved.
If someone is missing in the map, check the rig's position in their GLB: it must be 0,0,0 (Chanaka's was 50 m away after a hand re-export).
