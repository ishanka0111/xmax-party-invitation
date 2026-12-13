# Project context for Claude Code

Funny 3D invitation website for the **IT Blast Year-End Christmas Party 2026** (office party).
Owner: Sanjula (software engineer, .NET / Angular / Azure).

## Event facts (do not change unless told)
- Friday 18 December 2026, from 6:30 PM onwards (countdown: 2026-12-18T18:30:00+05:30; calendar invite 6:30–11:30 PM)
- Venue: Nugegoda IT Premises (the office)
- Highlights: Fun games, Unlimited food, Unlimited drinks, Gifts for game winners
- Dress code: Men black & blue; Women black & red
- Tagline sticker: "It's a Friday night!"

## Tech
- Plain static site, no build step: `index.html` + `style.css`. index.html has two scripts:
  a plain `<script>` (page: countdown, menu, calendar, jokes, toast/confetti; its FACES/LINES/rand/toast
  globals are shared) and the 3D map `<script type="module">`. Keep page features out of the module so
  the page still works if Three.js can't load (the module sets `window.mapReady`; otherwise a fallback
  card appears in the map).
- Images: pages use the optimized copies in `assets/opt/` (team-900/1600.jpg, faces/*.png at 320 px).
  `assets/og.jpg` = 1200×630 link preview, `assets/icon-180.png` = home-screen icon. Originals stay as sources.
- Hosted on GitHub Pages from main (root): https://sanjula39.github.io/xmax-party-invitation/ ; og:image / og:url in the <head> use that full URL.
- Three.js 0.170 via import map from jsDelivr; CSS2DRenderer for the zone labels and the
  bobble-head stickers that float in the 3D scene.
- Must keep working when `index.html` is opened directly from disk (file://), so: no
  separate JS modules loaded by path, and no image textures loaded into WebGL
  (use HTML <img> through CSS2DObject instead), unless we switch to a dev server / Vite.

## Look & feel (matches the approved poster)
- Dark night background #0B0710, neon glows: red #FF3B4E (headline), gold #FFC857,
  purple #A855F7, pink #FF2E88, cyan #22D3EE, green #39FF88.
- Fonts: Unbounded 800 (headlines), Instrument Serif italic (accents like "Year-End"),
  Geist (body).
- Humour: the four "Santa squad" faces in `assets/faces/` (champagne, sleepy, floor, chill)
  appear randomly: bobbing in the 3D scene and stickers on cards (the peeking faces and the photo band were removed on purpose).

## Page structure
1. Hero: team Santa photo (assets/team.jpg) + neon title, nav with a highlighted "3D Map" item.
2. Details + countdown. 3. **3D Map section (#map)** — the Three.js scene lives in `.map-frame`.
   Behind the start card the map shows the fitted bird's-eye overview (`overviewView()` fits the floor
   to the frame). "Enter the party" plays a ~6 s skippable fly-through (`startIntro`, once per visit via
   sessionStorage) that lands in walk mode at START. Phones (`phoneMQ`) open the map as a fixed fullscreen
   overlay (`setFull`, ✕ closes and shows the card again so swipes scroll the page); desktop gets a ⛶ button
   (Fullscreen API). Graphics quality High/Low (`setQuality`): auto from device + first 4 s FPS, manual
   switch saved in localStorage. Walk mode shows `walkOnly` (upper walls, front wall, ceiling at CEIL,
   string lights); bird's-eye hides it and shows the GPU snow. Labels (`updateLabels`): fade with distance,
   hidden behind walls in walk mode (own room's walls ignored), overlap culling, short text on narrow
   screens (`mkLabel` full/short), bobble heads scale with distance.
   Modes in the 3D map:
   - **walk (game-style):** first person at eye height 1.65, starts inside the entrance
     (START). ↑/W ↓/S walk, ←/→ (or Q/E) turn, A/D strafe, Shift run, mouse drag = look,
     click floor = walk there, click a far room / zone button = glide to its stand spot (`standFor`).
     Collisions: `buildColliders()` collects every BoxGeometry mesh that touches the floor and is
     ≥0.8 tall (walls, counters, DJ booth…) + the tree; rooms are entered through their door gaps.
     Top-left label shows where you are (`zoneAt`). Phones get a joystick (walk/strafe) + swipe to look.
   - **map (bird's-eye):** MapControls, floor stays flat, tilt limited, target clamped to floor.
   A start card ("Enter the party") covers the map until clicked (gives keyboard focus).
   - **IT Quiz Hunt:** questions + schedule in `quiz/questions.js` (plain script, loaded before the page
     script). Engine/pop-ups = `Quiz` in the page script (localStorage `quiz-v1`; `?quiz=preview` opens all
     rounds, stored as `quizPreview-v1`). The module adds the markers (`SPOTS` in plan px, `buildQuizMarkers`,
     `refreshQuiz` shows one marker per spot, `quizProximity` opens on walk-up, `quizGo` glides to a stand spot).
     Scores are local only until the Azure backend (PLAN.md Phase 4).
   - **Decor** (decor kit before `builders`): `put()` collects small repeated items (glasses, plates, vases + flowers, plants,
     balloons) and `flushInstances()` draws each kind as one InstancedMesh. Pictures, the December 2026 calendar and rugs are
     canvas textures (no image files). Washrooms have tiles, toilets in stalls, sinks + mirrors. Plants are solid (`decorColliders`).
   - **Office buddies** (`makeBuddy`, `pose`, `buddiesUpdate`): human-shaped cartoon people (joints at hips, knees,
     shoulders, elbows, neck), no real photos. Men: blue/black shirts with collar, buttons, belt, watch; women: red/black
     dresses + heels; hair styles, beards, glasses, some hold a drink. Each body segment is one merged mesh with vertex
     colours (`P()` + `M()`, `mergeGeometries`), ~11 draw calls a person, so there is no face LOD. `b.extra` buddies are hidden on Low graphics (17 on High, 11 on Low). Kinds: walkers on ROUTES,
     dancers, DJ, sitters, sleepers, one per washroom). Washroom gag `washUpdate`: shy, office-safe, player
     nudged back out. **Club lights** on the dance floor: `clubLights` + `clubUpdate` (additive fakes; 2 real
     SpotLights only on High via `decorLights`).
   - **Karaoke corner / the Mic Tysons** (`KARAOKE`, `micTysons`, `karaokeUpdate`, `speakerUpdate`): two elf buddies (`makeBuddy` opts
     `elf`, `shades`, `mic`) sing on the left edge of the dance floor next to a JBL-style party speaker (light rings pulse). Their real faces
     float above them as bobble heads (assets/opt/faces/elf-*.png). Walk up in walk mode and they turn their backs and refuse the mic
     (lines: `MIC_LINES` in the page script, shared via window). Page: "The Mic Tysons" card under the Legends (#mic-tysons, photo
     assets/opt/mic-tysons.jpg cropped from assets/mic-tysons.jpg, "Ask for the mic" button never succeeds).
   - **Christmas music** (`Music` in the page script): public-domain carols (Jingle Bells, We Wish You a Merry Christmas,
     Deck the Halls) synthesized live with Web Audio (no audio files). 🎵 button bottom-left (hidden while the phone map overlay is open);
     "Enter the party" starts it unless switched off before (localStorage `music-v1`). Songs are `SONGS`: melody "note:beats" + one chord per bar.
   - Personal invite links: `?to=Name` shows a greeting pill in the hero (page script, kept in sessionStorage).
4. IT Quiz Hunt section (#quiz). What's on, Legends, Dress code, "See you there" (#join: add to calendar .ics + Google
   Calendar; RSVP was removed on purpose).

## 3D scene — packed layout (started from the Figma "Office Plan")
Started from the Figma file "Office Plan" (A4 frame, 595 x 842 plan px); since 11 Dec the rooms are packed with
no gaps between rooms or between rooms and the outer walls, so the frame is now PW x PH = 470 x 605 plan px (about 26 x 33 m).
The bar and the dinner room keep their original places (bar on the left wall below VIP 3, dinner / buffet in the top-right corner).
The layout lives in the `PLAN` array in index.html (one entry per area, in plan px:
x, y, w, h + a `type`). `toW()` turns plan px into world units (K = 0.055): plan top = back wall, plan bottom (washrooms) = front.
Back wall, left to right: VIP 1, VIP 2, Dinner / Buffet (door 'x-' at doorAt 120, on its hall side below VIP 2). Left wall: VIP 1, entrance lobby (door at ENTRANCE, y 125),
VIP 4, VIP 3, Bar (doors 'x+'). VIP 1-4 are the same size (120 x 90). Right side: VIP 5 (100 x 90, door 'z+' onto the dance floor) on the
right wall under the dinner room, the Christmas tree (TREE_AT) in the hall left of VIP 5, dance floor below, DJ under the dance floor. Middle: sitting area. `PARTITION_Y` (505) = wall to the back band:
male washroom | resting area | ladies washroom (door gaps in PARTITION_GAPS).
A PLAN entry may set `doorAt` (plan px along its door side) for an off-centre door; `doorOff(r)` → `curDoorOff` → lowWalls.
Walled rooms (`WALLED`: vip, dining, bar, wash) build their walls with `lowWalls`; `skipSides(r)` (via `curSkip`) leaves out a side
on the outer wall, on the partition, or already walled by a neighbour, so shared walls are built once (no z-fighting).
VIP, dinner and bar walls are frosted glass (`frostedGlass(tint)`: alphaMap canvas, frosted band at eye height) with an aluminium
frame drawn as instanced 'frame' boxes (`put`). Instanced meshes are skipped by `buildColliders` (their bounds cover the whole
floor); the glass wall boxes themselves are the colliders. Every VIP room has a lounge (sofa, coffee table) and an office corner
(desk, laptop, lamp, office chair) on its left wall; VIP 1 has a big smart TV on the back wall (`tvTex`) with the sofa facing it.
The bar keeps the label 'Bar'; its name 'සිහින Villa' is a neon canvas sign on top of its hall-side glass wall, over the door. The bar counter sits near the back wall (`cz`) with stools and high tables in front; the bar door is on its right ('x+').
Wall-mounted things in rooms stand .2 in from the room edge so they stay clear of the outer walls.
`ROUTES` = guest walking paths (moving gold arrows). Quiz marker spots (`SPOTS`) and hall decor positions are in plan px too:
move them with the rooms. Each `type` has a builder in `builders` (vip, dining, bar, sitting, dance, dj, resting, wash).
Camera presets are in `VIEWS`; zone buttons in the hero use the same keys.
To move or resize an area: edit its numbers in PLAN, then check ROUTES, SPOTS, PARTITION_GAPS and the hall decor block.

## Later
- See PLAN.md: hosting on Azure Static Web Apps, IT quiz hunt game + leaderboard, music, directions link.
