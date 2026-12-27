# Project context for Claude Code

Funny 3D invitation website for the **IT Blast Year-End Christmas Party 2026** (office party).
Owner: Sanjula (software engineer, .NET / Angular / Azure).

## Event facts (do not change unless told)
- Friday 18 December 2026, from 6:30 PM onwards (countdown: 2026-12-18T18:30:00+05:30; calendar invite 6:30–11:30 PM)
- Venue: Nugegoda IT Premises (the office), Google Maps: https://maps.app.goo.gl/jUpFYfgbF3HPB21C7
  (Where card "Get directions", "Directions" button in #join, and the calendar invite details)
- Highlights: Fun games, Unlimited food, Unlimited drinks, Gifts for game winners
- Dress code (since 16 Dec): red, black & green for everyone (the map people still wear the old one: men black & blue, women black & red)
- Tagline sticker: "It's a Friday night!"

## Tech
- Plain static site, no build step. Files:
  - `index.html`: HTML only (head, sections, map frame markup) + the import map and the script tags.
  - `style.css`: all styles.
  - `js/page.js`: the page script, a plain `<script>` (countdown, menu, calendar, jokes, toast/confetti, Quiz engine
    and pop-ups, Music). Its top-level globals (FACES, LINES, rand, toast, Quiz, Music…) are shared with the map.
  - `map/map.js`: the 3D map, a `<script type="module">` (Three.js). Keep page features out of it so the page still
    works if Three.js can't load (the module sets `window.mapReady`; otherwise a fallback card appears in the map).
  - `people/characters.js` (character data + dialog lines): plain data script loaded before the page script.
  - `people/studio.html`: the people studio (team tool, not linked from the site): each real-looking model one at a time with
    a height ruler and the look options, and a face match from a photo (MediaPipe, in the browser; the photo is never
    saved); Save writes `people/blender/looks.json` (only through `tools/serve.ps1` on this
    computer), `people/blender/looks.ps1` rebuilds the changed people in Blender (see `people/blender/README.md`).
  - `api/`: the quiz API (Vercel serverless functions, plain Node, no npm packages) + `api/_quiz.js` = questions,
    answers and schedule (also loaded by the page in offline mode). `vercel.json` blocks direct downloads of `api/_*`.
- Team (since 20 Dec only two: Anurudda is out): Sanjula = `index.html`, `style.css`, `js/page.js` (the website); Ishanka =
  `map/map.js`, `people/` (characters, dialogs, models, Blender), `api/` (quiz, museum), the 3D map.
  Work on a branch, merge to main by PR. README.md has the run / deploy steps.
- Images: pages use the optimized copies in `assets/opt/` (team-900/1600.jpg, faces/*.png at 320 px,
  squad/*.webp = full-body transparent cut-outs, trimmed, 760 px long side, sources in `assets/squad/`:
  champagne, sleepy, floor, chill = the Legends cards (champagne also toasts in the #join corner),
  elf-glasses + elf-shades = the Mic Tysons card).
  `assets/og.jpg` = 1200×630 link preview, `assets/icon-180.png` = home-screen icon. Originals stay as sources.
- Repo: https://github.com/ishanka0111/xmax-party-invitation (main = live). Collaborator: Sanjula.
- Hosting: Vercel, https://xmax-party-invitation.vercel.app/ (static files + `api/` functions, deploys main on every
  push, a preview URL per PR) with Upstash Redis for the quiz (setup in README.md). og:image / og:url use that URL.
  The old repo Sanjula39/xmax-party-invitation (and its GitHub Pages copy) is no longer the live site.
- Three.js 0.170 via import map from jsDelivr; CSS2DRenderer for the zone labels and the
  name tags / speech bubbles in the 3D scene (no bobble heads in the scene any more: removed on purpose).
- Needs a web server for the 3D map (a module file does not load from file://): run `tools/serve.ps1` (http://localhost:8765, also on the LAN for phones) or any
  static server. Opened from disk, the page itself still works and the map shows its fallback card.
  No image textures loaded into WebGL (use HTML <img> through CSS2DObject, or canvas textures), except the river painting in the resting area (`RIVER`, `assets/opt/river.webp`; click / tap it = a monk's voice reads its line, `painting-1` in voice-lines.md), the window view
  (`assets/opt/office-view.jpg`, `office-view-right.jpg`, `office-view-back.jpg`), the people's GLB pictures and the four comic
  "no entry" stickers of old friends, all on the left entrance door leaf seen from outside, in one row right under the five "no ..." signs, same size and columns (a 2 x 5 grid) (`assets/banned/*.webp`, made by the team, `loadBanned`, `BANNED_ROW`: room for five). The right leaf has a small "IT BLAST" name board (canvas).
  The real-looking people (`people/models/*.glb`) load only on High graphics; on Low the cartoon people stay,
  so the page never depends on them.

## Look & feel (matches the approved poster)
- Dark night background #0B0710, neon glows: red #FF3B4E (headline), gold #FFC857,
  purple #A855F7, pink #FF2E88, cyan #22D3EE, green #39FF88.
- Fonts: Unbounded 800 (headlines), Instrument Serif italic (accents like "Year-End"),
  Geist (body).
- Humour: the four "Santa squad" faces in `assets/faces/` (champagne, sleepy, floor, chill). The page uses the full-body
  3D cut-outs (`assets/opt/squad/`): the loader (champagne Santa hopping, "Popping the champagne…"), the What's on
  stickers (fixed: games = shades elf, food = sleepy, drinks = champagne, gifts = tinsel guy), Legends, Mic Tysons and
  #join (the peeking faces, the photo band and the bobble heads in the 3D scene were removed on purpose).

## Page structure
1. Hero: team Santa photo (assets/team.jpg) + neon title, nav with a highlighted "3D Map" item.
2. Details + countdown. 3. **3D Map section (#map)** — the Three.js scene lives in `.map-frame`.
   Behind the start card the map shows the fitted bird's-eye overview (`overviewView()` fits the floor
   to the frame). "Enter the party" plays a 10 s fly-through + a 2.5 s rest on the title (`HOLD`) (no skip on purpose; the buttons hide: `.map-frame.intro`;
   `prewarm` compiles the shaders and uploads the pictures beforehand and real people are not put in during it, so it doesn't stutter) (`startIntro`, once per visit via
   sessionStorage) that lands in walk mode at START. It is ONE continuous cinematic move (`introShots`, rebuilt if the
   screen shape changes): keys `K` = [time, camera, look]; the camera moves by arc length along a centripetal
   Catmull-Rom (`getPointAt`) with a monotone-cubic time map (`timeMap`), so the speed changes smoothly and never stops
   before the end; the look point glides after its goal (lerp) and the camera banks a little into turns (`roll`).
   The move: bird's-eye down to the front of the Christmas tree (sitting-area side), a quick turn round the tree, then
   backwards across the hall into the entrance corridor (looking the other way from where it moves), through the gap
   between the two words of the "SIHINA VILLA / PROUDLY PRESENTS" title, backing on out of the door and settling slowly in the middle of the lift lobby (`BACK`; the walk starts there) looking in at the title
   while it fades. The title (`TITLE`, `titleUpdate`: real 3D extruded letters, Helvetiker Bold from the three.js CDN;
   gold metal to match the golden hour: metalness 1 + an envMap made from a small canvas sunset (PMREM) + a vertex-colour
   gradient, bright top to deep amber foot; the small line is pale champagne gold)
   flies in letter by letter as the camera passes through it (`passT`) with a whoosh + sparkle; the intro runs without it if the font can't
   load. No camera turn at the door on purpose. The title stands square (no tilt) in the entrance corridor, 3 m in
   from START, facing START; it fits the corridor and shrinks on portrait screens. Keep the hall between the corridor
   and the tree clear (the balloon bunches were moved out of the camera path). Phones (`phoneMQ`) open the map as a fixed fullscreen
   overlay (`setFull`, ✕ closes and shows the card again so swipes scroll the page), played in landscape only (`landscape`: Android gets
   real full screen + an orientation lock; held upright, a "Turn your phone sideways" card covers it and the fly-through waits: `needTurn`); "Enter the party" opens the real full screen on computers too, with a ⛶ button
   (Fullscreen API). Graphics quality High/Low (`setQuality`): auto from device + first 4 s FPS, manual
   switch saved in localStorage (computers only). Phones (`isTouch`) have no switch: High tuned for phones (256 px
   pictures, no shadows, pixel ratio 1.5), dropping to Low by itself under 24 fps or on a lost WebGL context
   (remembered in `mapQualityPhone`). Walk mode shows `walkOnly` (upper walls, front wall, ceiling at CEIL,
   string lights); bird's-eye hides it and shows the GPU snow. Room labels are OFF on purpose (`SHOW_LABELS = false`). When on (`updateLabels`): fade with distance,
   hidden behind walls in walk mode (own room's walls ignored), overlap culling, short text on narrow
   screens (`mkLabel` full/short).
   Modes in the 3D map:
   - **third person (since 17 Dec, the default):** `view3`, `applyWalkCamera`: the camera sits behind you over the right shoulder (`CAM3`) and pulls in at walls (`freeDist`, ray on `occluders`); 👁 button (`#view-btn`, made in map.js, walk mode only) / V = first person, kept in localStorage `map-view-v1`. Your body = `you` (`youBuild` on "Enter", `youReal`, `youUpdate`): a copy of the person you picked, cartoon on Low, their real model on High, walk / idle / talk clip by your speed. **Your double:** the party character with your name is still in the map; find them and talk: `MEET_LINE` (or `PARTY_LINES.meetYou`), the camera swings to a two-shot (`meet`), then a little film (`meetFilm`, `meetCam`; no walking, any key / tap skips: `meetEnd`): the camera follows them as they walk off (`FOLLOW_T` 3.5 s), cuts to the lift lobby, the lift dings (`sfx ding`) and opens (`LIFT_DOORS`, `liftDoors`), they step in, turn and wave, the doors close, gone (`meetLeave`, `leaveUpdate`, `goneFor`), then back to you; once per visit (sessionStorage `metDouble-v1`). The line has a voice: `meetm` / `meetf` (by your gender, `MEET_VOICE`), section 1c of `people/voice-lines.md`, made with `tools\voices.ps1 -Only meetm,meetf`.
   - **walk (game-style):** first person at eye height 1.65, starts inside the entrance
     (START). ↑/W ↓/S walk, ←/→ (or Q/E) turn, A/D strafe, Shift run, mouse drag = look,
     click / tap the floor = walk there (round walls via `navPath`, `walkPlayerTo`; no jumping since 16 Dec), click / tap a
     person (`charHit`) = walk up to them and talk. The row of room buttons was taken out on purpose (17 Dec); bird's-eye: click a room = fly to it.
     Collisions: `buildColliders()` collects every BoxGeometry mesh that touches the floor and is
     ≥0.8 tall (walls, counters, DJ booth…) + the tree; rooms are entered through their door gaps.
     The location label (`#map-where`) is hidden on purpose. Phones get a joystick (walk/strafe) + swipe to look; on touch screens the talk prompt / box sit at the bottom, the box right of the joystick (`.map-frame.touch` in style.css). No click needed to turn on a computer: the mouse resting near
     the left / right edge turns the view (`edgeFrom`); a tap / click that is not a walkable floor spot turns you toward it (`turnTo`).
   - **map (bird's-eye):** MapControls, floor stays flat, tilt limited, target clamped to floor.
   A start card ("Enter the party") covers the map until clicked (gives keyboard focus). Since 16 Dec the guest first picks
   their own name on it (`me`, localStorage `map-me-v1`: type → up to 6 suggestions from `CHARACTERS`, also by `ALIAS`
   (Amal → BOSS, Dushyantha → Duka, Gayan Chathuranga → GayanC); only a name from the list counts, "not you?" changes it;
   "Enter" is refused until then). Their gender keeps them out of the other washroom (`noGo` in `step`, a toast; both are already stopped at the start of the passage to the other washroom); a quiz note
   in that washroom opens from where they stand (`quizGo`). Payyagala was renamed Thiwanka on 16 Dec (model, voice, looks).
   - **IT Quiz Hunt** (since 16 Dec the questions are in Sinhala, about the map people and their lines, no tech questions): two days only: round 1 Thu 17 Dec, round 2 Fri 18 Dec (closes 5 PM), 15 questions each.
     Questions + answers + schedule in `api/_quiz.js`. Engine/pop-ups = `Quiz` in `js/page.js` (waits on `Quiz.ready`).
     Online: `/api/quiz` (cards without answers, text only for open rounds), `/api/open` (speed-bonus timer), `/api/answer`
     (checked + stored once on the server), `/api/leaderboard`, `/api/login` (since 17 Dec a score belongs to a name + 4-digit PIN: same score on every phone and browser; given at the **fingerprint machine** (`FP`, `doorUpdate`, `fpOpen` in map.js; `needPin`, `pinAtDoor`, `pinView` in page.js): a small one on the left door post, lift lobby side, kept plain on purpose; the entrance glass door stays shut until the PIN is right, once per browser; open at once if it is already known there, offline, or if the server doesn't answer (`FP.pass`). `gate` asks at a quiz note for anyone who got in without it; forgotten PIN: `HDEL acct "<name>"` in Upstash, see login.js). The right answer shows right after answering (asked 17 Dec); the options' order differs per player; Redis keys in `api/_lib.js`. The player
     has a random id + the name picked on the map's start card (`Quiz.setName`; no name box in the quiz since 17 Dec) (localStorage `quiz-player`; `me.ids` = the id of each name played on this device). `Board` = the shared leaderboard: NOT on the page or in the quiz pop-up on purpose, only in the map (`boardTV`: a TV hanging
     over the sitting area: top 8, or top 7 + your own place). Offline (no API: local server, GitHub Pages): loads `api/_quiz.js`,
     scores in localStorage `quiz-v2`. `?quiz=preview` opens all rounds (`quizPreview-v2`, never on the leaderboard;
     live site needs `&key=QUIZ_PREVIEW_KEY`, Vercel preview deployments don't). No glowing
     markers on purpose: each question is a yellow "?" sticky note on a laptop (screen, or the back of the lid), the VIP 1
     TV, a picture, a calendar or a washroom mirror. The room builders register the spots with
     `hideAt(id, parent, x, y, z, { note:size, ry })` (`HIDE`; without `note` = a flat card on a table / chair); `laptopAt()`
     adds the extra laptops (bar, DJ, two sitting-area tables). `buildQuizMarkers` puts the notes there, `quizHit` = tap/click
     (not through walls in walk mode), `quizProximity` sets `nearNote` when you stand in front of one looking at it: the
     talk prompt then says "📝 Read the note" (T / Enter / tap opens it; nothing opens by itself), `quizGo` glides to a stand
     spot in front of it. Answered notes disappear. The progress panel only hints the room (no "go" button).
   - **Challenges** (17 Dec): **mix puzzles** = two photos in 12 pieces (`QUIZ_PUZZLES`, `quizShuffle` in `api/_quiz.js`; `assets/opt/puzzle-1/2.jpg`, also WebGL pictures),
     in a frame on a coffee table of the sitting area (`puzBoard`, `puzNow`, `buildPuzzles`, `paintPuzzle`; in `quizMarkers` with `puz:true`); the **newspaper** "නත්තල් පුවත්" lies on another one (`paper` in page.js: the news, no scores on purpose), `puzzleCard` in page.js, `/api/puzzle` replays the swaps;
     100 points each, no time limit; pz1 from Thu, pz2 from Fri (`opens`). **X2** = round 2, 5 questions (`double` of the round): `betCard` asks before the question shows, `/api/open` stores the bet (`|2`), right = the
     points twice, wrong = minus, never below 0 in all. Every round 2 question = 150 points (`points` of the round); easy / medium / hard is never shown on purpose. **Round 2's places are mixed per player** (`quizSpots`; the map re-places the notes: `placeNotes`). **Golden notes** (`golden` in tools/quiz-secret.json, `api/golden.js`): g1 10:30 AM, code from the map (floor, banned friends, gents signs, mic hogs), g2 2:00 PM, three digits per player (`goldDigits`): newspaper (`paper`), DJ board (`djDigit`), T-Aunty (`openTalk`). A gold note on one of round 1's spots per player (`goldPlace`), `goldCard` in page.js, 3 tries a minute apart, 200 / 100 / 50 then 25. **g3** (7 PM, asked 18 Dec): a 3-digit code from the map (T-Aunty's tray, the sleepers, BOSS's TV meeting), its own points `pts` 300 / 200 / 100 then `late` 10, on a round 1 spot free of g1, g2 and the 4:30 questions (`quizGold3` in _quiz.js). Round 1 closed at 00:00 on the 18th (`closes`).
   - **Party night** (18 Dec): the quiz closes at **10 PM** (was 5 PM). 10 more round-2 questions open at 4:30 PM (`opens` per question, r7q1..r8q5, on round 1's old spots: `quizSpots`); drafts in tools/quiz-draft.md (gitignored), `draft2json` puts them into quiz-secret.json. After an answer the card says how many points it takes to pass the next one up (`nextUp`, leaderboard `me.next`). **Big screen** `?podium=<host>&screen` (`SCREEN`, `screenStart`; a common screen: no name, no player, no "ඔයා" row on the TV): since 18 Dec noon the sitting area looking at the leaderboard TV (`SCREEN_CAM`; the party goes on round it; the TV hides the scores after 10 PM there too; the dance-floor crowd `screenCrowd` is no longer used), a small bar with the ticker + countdown (`screenBoard`) in the bottom middle, two photos from last year's party projected on the ceiling, only the people, no frame or background (`SLIDES`, `ceilingSlides`, `assets/opt/memory/`), and ⚡ **flash questions** (`flashGo`; `api/flash.js`, `flash` in quiz-secret.json: f1..f5 start by themselves (`CFG.flash` in _quiz.js: 8 PM, then every 2 min; `onNow` in flash.js), 10 s (phones poll every 1.5 s); from 7 PM the screen shows a countdown + a QR code in the bottom left corner (`.sq`) to the site (`screenQR`, qrcode-generator from jsDelivr), then a small QR in the corner, first five 100/75/50/25/25; phones poll it from 5 PM: `flashCard` in page.js).
   - **Anti-cheat** (18 Dec, some played through AI browser agents like Codex): `api/flag.js` + `flag` / `geo` in `api/_lib.js`, Redis hash `flags`. Strong signs: the hidden AI trap button on every question / flash card (`aiTrap` in page.js, `.ai-trap` is off screen but in the page an AI agent reads), a bot browser (`navigator.webdriver`), answers from outside Sri Lanka (`x-vercel-ip-country` != LK, in answer / flash / golden). Weak (only logged): copying a question. Caught = a red "PROHIBITED ACCESS" screen (`caughtScreen`), off the leaderboard, and the name on the tablet on BOSS's desk in VIP 1 (`TAB`, `tabPaint`, tap = `Quiz.wall`). Weak (logged): an answer clicked by a script (`e.isTrusted` false, kind `js`). The trap is a 1 px clipped button inside the card (sr-only style, so agents that read only the screen see it). A `bot` sign is sent only by a player with a name (Vercel opens every deploy in a headless Chrome from San Jose). Host list: `/api/flag?host=<key>`; Ishanka is the admin: his PIN-checked id (`owner` = Ishanka) gets the same list with `?all=1` (tap the tablet as Ishanka). Undo: `HDEL flags <player id>`. Each sign keeps its proof (`flaglog:<player>`: time, question, country + city, browser), shown on the red screen and to the host (tap the tablet with `?podium=<key>`). Kept secret on purpose: NOT on the poster or in the newspaper (asked 18 Dec), and the word "Codex" is shown nowhere. The poster + newspaper tell about flash 8 PM / podium 10 PM.
   - **Winners podium** (18 Dec): from 10 PM `/api/leaderboard` hides the names (`hidden:true`; the TV says so) except for `?host=` = `host` in tools/quiz-secret.json (in `_secret.js`). The host opens the site as `?podium=<host>` (`Board.host`), walks in, and the 🏆 button (`podBtn`, `podium`, `podiumShow`) shows 3rd, 2nd, 1st on blocks on the dance floor (drum roll `sfx drum`, `fanfare`, confetti; the dancers leave the floor).
   - **Secrets** (17 Dec, the repo is public): round 2's questions + answers (and the golden notes) are NOT in `api/_quiz.js` (only id, place, topic): they live in
     `tools/quiz-secret.json` (gitignored, only on Ishanka's computer; never commit or paste it), `tools/secret.ps1` locks them into `api/_secret.js`, `unlock` in `api/_lib.js` opens it
     with `QUIZ_SECRET_KEY` (Vercel env; same key in the Windows user variable). After changing a question: run the script, commit `_secret.js`. `/api/quiz` says `locked:true` if the key is missing / wrong.
     Offline (local server) round 2 has no questions. Old versions are still in the git history.
   - **Decor** (decor kit before `builders`): `put()` collects small repeated items (glasses, plates, vases + flowers, plants,
     balloons) and `flushInstances()` draws each kind as one InstancedMesh. Pictures, the December 2026 calendar and rugs are
     canvas textures (no image files). Washrooms have tiles, toilets in stalls, sinks + mirrors; each has an open double door (blue / pink), six funny signs on the outer wall beside it (`toiletRules` gents, `ladiesSigns` ladies: canvases), with its two quiz notes (`wash?-mirror1..2`) under them. Five small "no ..." signs (`banSigns`, drawn on a canvas) are a sticker on the glass of the left entrance door leaf. Plants are solid (`decorColliders`).
   - **Office buddies** (`makeBuddy`, `pose`, `buddiesUpdate`): human-shaped cartoon people (joints at hips, knees,
     shoulders, elbows, neck), no real photos. Men: blue/black shirts with collar, buttons, belt, watch; women: red/black
     dresses + heels; hair styles, beards, glasses, some hold a drink. Each body segment is one merged mesh with vertex
     colours (`P()` + `M()`, `mergeGeometries`), ~11 draw calls a person, so there is no face LOD. Extras: one per washroom (anonymous). Washroom gag `washUpdate`: shy, office-safe (the lady sits on a toilet, `b.seated`, and stays seated), player
     nudged back out.
   - **Real-looking people** (`loadRealPeople`, `attachReal`, `realUpdate`): Blender + MPFB (MakeHuman) models,
     one Draco GLB each in `people/models/` (~0.5 MB) + `clips.glb` (0.6 MB: a bare skeleton with the shared clips, kept apart so a Blender rebuild can't break them: MP_Walk, MP_WalkFormal,
     MP_Idle, MP_Talk, MP_Dance, MP_Sit, MP_SitTalk, MP_Interact, retargeted from Quaternius UAL, all CC0). Loaded
     when the map is on screen and graphics are High (http only); each replaces that person's cartoon inside the same
     `c.b.g`, so walking, trips, talking and tags keep working. Clips are shared by bone name; the pelvis track is
     scaled per person (`restHip`). `realUpdate` picks the clip from the state (walk, sit/sitTalk, dance, talk, idle).
     Pictures are shrunk on load (`shrinkTex`: 512 px, phones 256 px; ~680 MB of GPU memory at 1024 crashed phones);
     a lost WebGL context switches to Low and reloads. The extras (washroom people, the Trio) are real
     too on High (`extraFile`: a named extra (`b.name`) loads `<name>.glb`, the rest `extra-*.glb`; `attachExtra`, `extrasRealUpdate`; the DJ raises his tattooed left arm: `djArm` aims the arm bones up after the dance clip). Self-light (emissive = own texture) keeps them readable in the dark club; beards (Quaternius CC0, fitted per face)
     and specs (BOSS, Thilina, Dineth, Deshika) are in the models. Rebuild: `people/blender/README.md`.
   - **Party characters** (`people/characters.js`, plain script loaded before the page scripts: `CHARACTERS` +
     `PARTY_LINES`): the named office buddies, first names only: 49 people (16 more added 16 Dec, `Avantha` to `ChamodH`, GayanC = Gayan Chathuranga, ChamodH = "Chamodh (hoda)", not the same person as Chamod: looks set in the people studio; before that 33: the whole IT team + Gihan from the
     labeled team photo, incl. 4 ladies: Sanduni, Navoda, Imandi, Bonani; looks read from the photo, colours kept to the
     dress code). `makeBuddy(i,{ch})` gives
     each their own clothes (T-shirt/shirt, sleeves, tucked, pockets, denim), hair, beard, build (`BUILDS`, head keeps
     its size) and extras (specs, AirPods, watch, smart watch, necklace, ring); ladies: a dress in `topColor` + hair
     'long' | 'ponytail' | 'bun' (`WOMAN_HAIR`). `HOME_SLOTS`: where each home is
     (VIP 1 TV, VIP 2-5 office chair at the desk (`desk:true`: uses the desk laptop, no lap laptop), the three bar high tables,
     dance floor, sofas, `buffet` counter, `karaoke` by the JBL, `dj` behind the decks). Chanaka, the DJ (home `dj`, act `dj`, `stay`; since 17 Dec a normal party
     character: he stops and talks, and as a double he leaves by the lift): stands on the booth's .5 m platform (`home.y`, `djFloor`), "DJ CHANA" on the LED
     board behind him (`djLed`), arm-cut denim T-shirt, `sleeves:'none'`, `tattoo` on the left forearm; tapping him walks you to the front of the decks (`isDJ`).
     **DJ console**: only for the guest who picked Chanaka, once his double has left: behind the decks the prompt says "DJ console"
     (`deckMine`, `atDeck`, `openDeck`): bass drop, next beat, light colours (`DECK_BTNS`; `Music.djDrop`, `Music.djNext` in page.js).
     All 49 have a real-looking GLB now (named chars: `REAL_MODELS`); a name left out of it stays a
     cartoon on High too (add the name there after building a model). Optional `skin` (`SKIN_TONES`: fair, wheat, brown, dark)
     and `stay:true` (never takes a trip: Shamendra works at the VIP 2 desk all night; his real model types: `deskArms` swings
     the arms of the sit clip forward to the keyboard). `charsUpdate`: home act (meeting, drink, dance, chat, laptop, eat, sing), then
     trips (`tripFor`: washroom stall → sink, buffet, bar, dance, tree selfie, VIP room, visit a friend; `MAX_TRIPS` out
     at once) on the walk grid (`buildNav`: colliders + low furniture, `navPath`: A* + string pulling). `chatter` starts
     SILENT chats between neighbours (they face each other and gesture; no text on purpose). Names are hidden on purpose so
     players guess who is who (`SHOW_NAMES = false`: no tags, "💬 Talk"; true brings them back). Since 16 Dec the talk box shows the name
     (`boxName`), and everyone reacts: a walker stops while you stand in front of them (`nearChar`) or talk, dancers and
     singers stop and talk to you, all turn to you (real models: the talk clip). Name tag only
     (`.char-tag`, `charLabels`: near + not behind a wall in walk mode, zoomed in in bird's-eye). Always shown on Low.
     **Talking to someone** (game style, `talkUpdate`/`talkKey`): walk up → "Talk to X" prompt (T / Enter or tap; E is
     turn right), talk box at the bottom (top on phones): their line types out and the box goes 2 s later
     (`TALK_LINGER`), or when their voice is done if that is later (`voiceBusy`); since 16 Dec no replies to pick (`TALK_REPLIES = false`; true brings back 1-3: `PARTY_LINES.you`,
     `doing`, `reply`, `bye`, and the singers' mic reply), Esc or walking away ends it; they stop wandering while you talk (`c.withPlayer`).
     **Homes and trips (16 Dec):** characters.js `goes:[...]` = the only places someone goes (`tripFor`: dance, buffet, bar, tree,
     vip, wash, hello, or one room vip2-5). Dinner room four (Prabash, Sampath, Avantha, Thiwanka: home `dinner`, the chairs
     round the dinner tables) only go out to dance; Thilina goes bar ↔ VIP 4; Janak lives in VIP 3, Janith in VIP 5, both working on a laptop on the sofa (`seat:'sofa'`, `lapLaptop`, `LAP_AT`) (each VIP
     room has the desk chair + a sofa place; desks go to `does:laptop` first). Nobody works at the VIP 3-5 desks any more (Pulasthi, ChamodH → bar, Thisara → buffet: asked 16 Dec). Thilanka, Manjula, Lawan, Wasana, Gayan, GayanC
     stay in the sitting area (`stay`); the other sitting people get up more often. People with `goes` and the sitting
     walkers skip `MAX_TRIPS`. The sleepers Sanduni + Shanada are party characters (home `sleep`, `lieUpdate`, `lieK`): asleep
     on the bean bags, now and then they get up, eat in the dinner room and lie down again; no talking while asleep.
     VIP 1 TV (`tvTex`) shows a generic video meeting (BOSS's "meeting"). **Club lights** on the dance floor: `clubLights` + `clubUpdate` (additive fakes; 2 real
     SpotLights only on High via `decorLights`).
   - **T-Aunty** (`Aunty`, since 17 Dec; characters.js home / does `tea`, `guest:false` = not in the "Who are you?" list, nobody plays as her): 5 feet, dark skin,
     bun, blouse + long skirt, goes from person to person all night with a tea tray (`tripFor`, `leave`; `teaTray`, `trayArms`, `trayUpdate`). Talk to her and
     she makes a scene: the cups rattle, people near her turn to look (`teaScene`). Passing near you she tells when the golden note comes (`TEA_NEWS`, `teaNewsUpdate`: a bubble + voice aunty-2 / -3). Model: `people/blender/aunty.py` (background Blender, no scene needed).
   - **Karaoke corner / the Mic Tysons** (`KARAOKE`, `jbl`, `speakerUpdate`): a JBL-style party speaker (light rings pulse) on the left
     edge of the dance floor. Dineth and Eranga are normal party characters (own trips, chats, talk) whose home is here
     (`HOME_SLOTS.karaoke`, `does:'sing'`): at home they sing with a mic at the mouth (cartoon: `c.mic` prop + `poseAct` sing;
     real: `realMic` on `hand_r` + `singArm`), no elf hats. Talking to them adds the reply "Mic eka poddak denna? 🎤", always
     refused (`PARTY_LINES.mic`; the page card keeps its own `MIC_LINES`). Page: "The Mic Tysons" card under the Legends (#mic-tysons,
     the two elf cut-outs assets/opt/squad/elf-*.webp; "Ask for the mic" button never succeeds).
   - **Voices** (Sinhala voiceover): `people/voice-lines.md` = the lines (Screen text, Voice = what is read, Style), edited in
     `people/voice.html` (team tool, saves through `tools/serve.ps1`). `tools/voices.ps1` makes `assets/voice/<name>/<line>.m4a`
     + `index.json` with Gemini TTS (key only in `GEMINI_API_KEY` on this computer, never in the site); `voicePlay` in map.js plays
     by the exact screen text, so a Screen text must be the same in `characters.js`. No recording = text only.
   - **Sound effects** (`map/sfx.js`: `sfx(name, volume)`, all made live with Web Audio, silent when the music is off): wind, sleigh bells and
     title in the fly-through; `stepSound` (footsteps); pop (talk), feedback (the mic is refused), paper / right / wrong (quiz, `hooks.onAnswer`),
     flush (washroom gag); `placeSounds` = glasses in the bar, water near the washrooms, snoring by the sleepers. `playVoice` also lives there.
   - **The Trio** — TAKEN OUT on 16 Dec (not wanted): `TRIO_ON = false` skips them and their bench, and their models
     are not loaded; the code stays, `true` brings them back. When on (`TRIO`, `trio`, `trioUpdate`): three anonymous guys (same navy T-shirt, `extra-trio1..3.glb`) who go
     everywhere together: one shared leader walks a `navPath`, they walk three abreast (a line where it is narrow),
     sit on their own bench, dance, look at the tree. All three the same size, but NOT in step on purpose:
     each a third of a stride apart (`TRIO.PH`, same pace so they never fall back into step), own turn pace.
     The fight cloud (dust, POW / BONK pops) was removed on purpose.
   - **Christmas music** (`Music` in the page script): public-domain carols (Jingle Bells, We Wish You a Merry Christmas,
     Deck the Halls) synthesized live with Web Audio (no audio files). 🎵 button bottom-left (hidden while the phone map overlay is open);
     "Enter the party" starts it unless switched off before (localStorage `music-v1`). Songs are `SONGS`: melody "note:beats" + one chord per bar.
   - Personal invite links: `?to=Name` shows a greeting pill in the hero (page script, kept in sessionStorage).
   - **Getting everyone into the 3D map** (the main goal of the page): every `[data-enter-map]` link (hero CTA "Pull up to
     the 3D party" with a glow + hint line, the `.map-nudge` cards at the end of Details, What's on and #join, the Mic Tysons
     link, the floating `#map-fab`) scrolls to #map and presses "Enter the party" for the guest (phones: fullscreen map).
     `#map-fab` (bottom-right) shows only after the hero and while the map frame is off screen; it reads "Back to the 3D
     party" after entering. Page copy uses a light Gen Z voice (fr fr, it's giving, no cap, slay…), kept office-friendly.
4. IT Quiz Hunt section (#quiz). What's on, Legends, Dress code, "See you there" (#join: add to calendar .ics + Google
   Calendar; RSVP was removed on purpose).

## 3D scene — packed layout (started from the Figma "Office Plan")
Started from the Figma file "Office Plan" (A4 frame, 595 x 842 plan px); since 11 Dec the rooms are packed with
no gaps between rooms or between rooms and the outer walls, so the frame is now PW x PH = 470 x 605 plan px (about 26 x 33 m).
The bar and the dinner room keep their original places (bar on the left wall below VIP 3, dinner / buffet in the top-right corner).
The layout lives in the `PLAN` array in map/map.js (one entry per area, in plan px:
x, y, w, h + a `type`). `toW()` turns plan px into world units (K = 0.055): plan top = back wall, plan bottom (washrooms) = front.
Back wall, left to right: VIP 1, VIP 2, Dinner / Buffet (door 'x-' at doorAt 120, on its hall side below VIP 2). Left wall: VIP 1, entrance lobby (door at ENTRANCE, y 125),
VIP 4, VIP 3, Bar (doors 'x+'). VIP 1-4 are the same size (120 x 90). Right side: VIP 5 (100 x 90, door 'x-' at doorAt 222: on the tree side, at the dance floor end; its desk sits
toward the back so the door stays clear) on the
right wall under the dinner room, the Christmas tree (TREE_AT) in the hall left of VIP 5, dance floor below, DJ under the dance floor. Middle: sitting area. `PARTITION_Y` (505) = wall to the back band:
male washroom | resting area | ladies washroom (door gaps in PARTITION_GAPS).
A PLAN entry may set `doorAt` (plan px along its door side) for an off-centre door; `doorOff(r)` → `curDoorOff` → lowWalls.
Walled rooms (`WALLED`: vip, dining, bar, wash) build their walls with `lowWalls`; `skipSides(r)` (via `curSkip`) leaves out a side
on the outer wall, on the partition, or already walled by a neighbour, so shared walls are built once (no z-fighting).
VIP, dinner and bar walls are frosted glass (`frostedGlass(tint)`: alphaMap canvas, frosted band at eye height) with an aluminium
frame drawn as instanced 'frame' boxes (`put`). Instanced meshes are skipped by `buildColliders` (their bounds cover the whole
floor); the glass wall boxes themselves are the colliders. Every VIP room has a lounge (sofa, coffee table) and an office corner
(desk, laptop, lamp, office chair) on its left wall; VIP 1 has a big smart TV on a stand + low cabinet in front of the back window (`tvTex`) with the sofa facing it.
The bar keeps the label 'Bar' (its old 'සිහින Villa' neon sign was removed on purpose; the name now lives in the intro title) and has a neon board "වෙල් ෆැන්ටා by Sihina Villa" in the middle of the bottle shelf (asked 17 Dec; a canvas texture). The bar counter sits near the back wall (`cz`) with stools and high tables in front; the bar door is on its right ('x+').
Wall-mounted things in rooms stand .2 in from the room edge so they stay clear of the outer walls.
Street windows (`WINDOWS`, plan px ranges per outer wall: left / right along y, back along x; `solidSide` builds the rest
of those walls): the left wall down to the partition (VIP 1, round and above the entrance arch `DOOR_GAP`, VIP 4, VIP 3, bar), the whole right wall down to the partition (dinner room, VIP 5,
dance floor, DJ; the ladies washroom stays solid) and the whole back wall (VIP 1, VIP 2, dinner room) are floor-to-ceiling
glass with aluminium mullions and a frosted band at
desk height (0.85–1.35 m). Outside each window stands a backdrop with the real view from the office, one photo per side
(`OUT`: left `assets/opt/office-view.jpg`, right `office-view-right.jpg`, back `office-view-back.jpg`, 1600 px from the
sources in `assets/view/`; the hall pictures hang on the partition; the only photo textures in the
scene; walk mode only), graded on a canvas into a golden-hour evening. Nothing hangs on those walls (the bar's picture
is on its front wall, VIP 2's on its right wall, the dinner room's on its front wall) except the dinner room's wreath. The party is a golden-hour evening: warm hemisphere light, a low orange sun (`key`) from the
street side, a dusk background (0x160B14) and a sunset sky in the entrance doorway (bird's-eye only, `entSky`). In walk mode the doorway opens to a small lift lobby (`LOBBY`, since 17 Dec: the office is on the 3rd floor): steel lift doors, "3rd FLOOR" signs, glass with the street view; on its left wall a poster with the specials of the party day and a countdown (`POSTER`, `SPECIALS` + `Quiz.news` in page.js; tap = read it); guests can walk out to the lift with the keys / joystick (`inLobby`), the map people never go there. The entrance door leaves are
frosted glass with an aluminium frame (built after `frostedGlass`).
`ROUTES` = guest walking paths (moving gold arrows; taken out on 17 Dec: `ROUTES_ON = false`). Quiz marker spots (`SPOTS`) and hall decor positions are in plan px too:
move them with the rooms. Each `type` has a builder in `builders` (vip, dining, bar, sitting, dance, dj, resting, wash).
Camera presets are in `VIEWS`.
To move or resize an area: edit its numbers in PLAN, then check ROUTES, SPOTS, PARTITION_GAPS and the hall decor block.

## Site closed (28 Dec, until the April New Year version)
- `closed.html` = the "Sihina Villa, CLOSED" page (needs no other file; a knock on the door = a funny line, one of them with a koha calling). Switch = the first redirect in
  `vercel.json`: on the live address only, every path (the API too) goes to it. Take that line out = the site is open again. Local and
  Vercel preview copies are not affected.
- The Redis database is to be deleted after a full copy: `tools/redis-backup.ps1` -> Documents\sihina-villa-backup\redis-backup.json (PIN hashes in it, so
  outside the project: serve.ps1 shows the project on the LAN; how to put it back is in the script). Without it the party API answers `storage`; Party Wrapped needs the copy in a new database.
- The April version is being planned: `tools/avurudu-plan.md` (gitignored on purpose: the repo is public and the story is a secret).

## Party Wrapped 2026 (20 Dec; "the museum" in the code, but the word is NEVER shown to guests: asked 20 Dec)
- One switch: `MUSEUM` in `people/museum.js` (loaded after after-party.js; adds `html.museum`; `MUSEUM_LINES` = the hints / the
  statue line). With it `AFTER_PARTY` is false. No quiz (`Quiz` null, `.quiz-part` hidden), `.museum-part` shown (the #wrapped section, nav link).
  The intro title stays "SIHINA VILLA / PROUDLY PRESENTS".
- API: `api/_wrap.js` (shared: `museum()`, `wrapped(pid)`; strong-flagged players are left out everywhere, the word for the cheat is never shown),
  `/api/museum` (public, cached 5 min: top 10, the 5 flash questions + winners, golden notes + codes + top 3, puzzles, quiz facts),
  `/api/wrapped?player=` (one player's own night, only for an id with a PIN owner). `api/login.js` gives no new PINs after the quiz closed
  (`nopin`), so nobody can take a name now and read its Wrapped.
- **The PIN is typed once, only at the fingerprint machine at the entrance** (as on the party day): `GATE` in map.js = `Quiz || WR`;
  `Wrapped.needPin` / `Wrapped.pinAtDoor` (page.js). A browser that already has the name's id gets in at once. `nopin` or "PIN එක නෑ"
  lets them in without one (localStorage `wr-pass`); a server error = `FP.pass`. No other PIN box anywhere (asked 20 Dec).
- **The Wrapped comes from BOSS in an envelope** (asked 20 Dec): BOSS stands inside VIP 1's door (`museum()`, a ✉️ `.env-tag` over his head,
  no trips); talking to him (`openTalk`) → his line → `Wrapped.envelope()`: a red envelope "To: <name>" with a gold seal, tap = it opens and
  the slides come out (no id = an empty envelope). If you play as BOSS, T-Aunty brings it. After that (`wr-got`) VIP 5's board shows your
  stats and tapping it opens the slides again. The page's #wrapped button only takes you into the map.
- Slides (`slides` in page.js, modal `.wr`): rank, quiz %, speed, brag, extras, where the points came from, a title (Party Champion, Flash King,
  Golden Hunter, X2 Gambler, Speed Runner, Night Owl…) → Share = a 1080 x 1350 picture (`navigator.share`, else download).
- Map (`museum()`, `MUS`, `WR`, `EXH`): VIP 1 TV = the flash questions (`tvT`), stand-up boards (`exBoard`) in VIP 2 golden notes, VIP 3 puzzles
  (with the two photos), VIP 4 quiz facts, VIP 5 your own night; the sitting-area TV = final top 8; the dance floor = Hall of Fame: gold statues
  of the top 3 on marble blocks (`hallOfFame`, `statueOf`; real models on High via `statueReal` once `realKit` is there); the lobby poster =
  the guide; BOSS's tablet hidden; no DJ set. Tap a board = its card (`exhibitHit`, `Wrapped.exhibit`). Everyone except BOSS and T-Aunty walks
  from board to board (`museumStands`, `tripFor` → `museumTrip`, act `look`). Offline the boards say the data is on the live site.
- **Their lines come from Redis** (asked 20 Dec): `/api/museum` has `lines` = { label: [...] }, made by `linesOf` in api/_wrap.js from each
  player's own night (`stats`), 3 at most: their Wrapped title, the rank (top 10 only; statue line for the top 3) and the best thing of their
  night (flash, golden note, quiz %, fastest answer, X2, puzzles). `ownLines` in map.js gives them to the characters, said one by one in
  turn (`c.lineAt`). No generic lines any more (asked 20 Dec): anyone without lines (didn't play, or caught: left out in `loadAll`) says
  `MUSEUM_LINES.hint`: three "too cool for the quiz" lines ("මට ඔය සෙල්ලම තේරෙන්නේ නෑ"…); the names in
  `MUSEUM_LINES.noPin` (played, but forgot the PIN) say `MUSEUM_LINES.forgot` instead. Text only: no voices for these.
- **Hand-written lines** (20 Dec): `lines` in tools/quiz-secret.json = { label: [...] } for the 26 players with a Wrapped, written from a
  copy of the live data (`tools/redis-snapshot.ps1`: read-only, needs the Windows user variables `UPSTASH_REDIS_REST_URL` +
  `UPSTASH_RO_TOKEN`, writes the gitignored tools/redis-snapshot.json; never the PINs or the cheat proof). Locked into api/_secret.js
  like the questions (`SECRET.lines`); they win over `linesOf`. To change one: edit the json, run `tools/secret.ps1`, commit `_secret.js`.

## The morning after (19 Dec, the party is over; replaced by the museum on 20 Dec)
- One switch: `AFTER_PARTY` in `people/after-party.js` (who is where, and their lines). `true` = no quiz at all (`Quiz` is null in page.js,
  `.quiz-part` hidden in style.css, no PIN door, notes, golden notes, puzzle, newspaper, lobby poster, scores TV, BOSS's tablet);
  `false` = the party night with the quiz again. The API and the scores are untouched. (The hero / map copy in index.html was changed by hand.)
- `out` = asleep on the floor (`afterParty`, `outPose`: posed once, limbs by direction, same for cartoon + real; `shutEyes`; a taken spot
  moves to the nearest free one and never blocks a passage; "Wake up" = a sleepy line). `woozy` = a hangover (hands on the head, swaying:
  `woozyPose`, `woozyReal`). Everyone else doesn't drink: awake (all the ladies, Prabash, Prasan, Duka, Shamendra, T-Aunty).
  `puke` = the anonymous man in the gents, on his knees at a toilet (`pukeUpdate`, `sfx puke`). The DJ set is silent.

## Later
- See PLAN.md: hosting on Azure Static Web Apps, IT quiz hunt game + leaderboard, music, directions link.
