# Upgrade plan — IT Blast Christmas Party 2026 site

Party: Fri 18 Dec 2026, **6:30 PM** (Asia/Colombo). Today: 11 Dec, so 7 days.
Audience: everyone in the office, interns to seniors, opening the link on both phones and desktops.

## Decisions made
| Topic | Decision |
|---|---|
| Hosting | Vercel (free) + Upstash Redis for the quiz leaderboard, deployed from GitHub on every push (decided 14 Dec; was Azure SWA) |
| RSVP | Removed; the section becomes a fun "See you there" |
| 3D map on phones | Lightweight preview card that opens the map fullscreen when tapped (no scroll trap) |
| Upgrades | Make it reliable and fast · practical info · more fun · personalised invites |
| Game | IT quiz hunt: questions hidden in the 3D map, answers earn points |
| Game rounds | A new set of questions unlocks each day; the leaderboard closes **18 Dec 5:00 PM** and winners get gifts |
| Player identity | Microsoft work login (SWA built-in auth); one player per account |
| Questions | Claude drafts them: .NET, Angular, MS SQL / stored procedures, Azure, AI & new tech, plus funny ones |
| Music | You provide an MP3 you have rights to; it stays off until the guest taps play |
| Directions | You send the Google Maps link |

## Issues found in the current page
1. If Three.js fails to load from the CDN, the whole script stops: the loader stays on screen, sections stay invisible, and the countdown/RSVP do nothing.
2. On phones the 3D map takes over swipes, so the page can't be scrolled past it.
3. RSVP shows confetti but saves nothing.
4. No navigation menu under 900px wide.
5. About 2.2 MB of images (each face PNG is ~380 KB but shown at 64–220 px).
6. The 3D scene is heavy for phones: ~12 point lights, shadows, 900 snowflakes moved on the CPU, ~200 materials.
7. No Open Graph tags or favicon, so the link preview in WhatsApp/Teams is bland.
8. No add-to-calendar or directions; the countdown just stays at 00 after the start time.
9. `100vh` hero jumps on mobile; animation time jumps after scrolling back to the map; legend cards don't work with a keyboard; peeking heads can cover buttons on phones.

## Phases (in order — each one is shippable on its own)

### Phase 0: Hosting (day 1)
- Push to a GitHub repo, then create an Azure Static Web App linked to it, with a GitHub Actions deploy.
- `staticwebapp.config.json`: routes, cache headers, `/api/*` restricted to signed-in users.
- The free plan's built-in Microsoft login accepts any Microsoft account, so the API checks
  the signed-in email domain (company domain only). This avoids paying for the Standard plan.
- Note: the site will no longer be fully usable from `file://` (the game needs `/api`). For local dev: SWA CLI (`swa start`).

### Phase 1: Reliable + fast — ✅ mostly done 11 Dec
Done: page script split from the 3D module (+ fallback card), optimized images, link preview + icons,
phone menu, `svh` hero, keyboard-accessible legends, smaller/rarer peeking faces.
Still open: vendor Three.js onto our own host (do it with the deploy), absolute og:image URL after deploy.
- Split the script so the page (countdown, reveals, menu, jokes) runs **before and without** Three.js;
  the 3D map loads lazily and shows a friendly fallback card if WebGL or the CDN fails.
- Serve Three.js from our own site (vendored) instead of relying only on jsDelivr.
- Images: WebP versions, faces at 256 px (~30 KB each), team photo responsive (`srcset`), lazy-load below the fold.
- Open Graph / Twitter tags + a 1200×630 share image + favicon/app icon.
- Mobile: hamburger menu, `svh` hero, larger tap targets, limit peeking heads on small screens.
- Fixes: clamp animation dt, keyboard-accessible legend buttons, empty `src` on sticker imgs.

### Phase 2: Practical info — ✅ done 11 Dec except the directions button (waiting for the Maps link)
- Countdown to **18 Dec 6:30 PM**, then switch to a "🎉 It's party time!" state.
- Add to calendar: `.ics` download (Outlook/Apple) + Google Calendar link.
- Directions button (Google Maps link you send) + exact time on the hero and details cards.
- Replace RSVP with a "See you there" section (confetti stays for fun).

### Phase 3: 3D map overhaul — ✅ built 11 Dec (tested at 1366×768 and 375×812)
Tested on 11 Dec at 1366×768 and 375×812.

**3D map UI issues found**
| # | Issue | Where |
|---|---|---|
| 1 | Walk → Bird's-eye keeps the camera at eye height (low close-up), status label goes stale; `setMode()` if/else never reaches `flyTo('overview')` | bug, all |
| 2 | Room labels show through walls ("VIP ROOM 1" + ghost "VIP ROOM" overlap at the start) | walk |
| 3 | "Dance floor" button lands on the floor edge looking down; top half of screen is empty sky | walk |
| 4 | Outside faces of room walls render flat black; first view is ~50% black | walk |
| 5 | No ceiling (black sky + snow); dance tiles huge and glaring | walk |
| 6 | Entrance is a solid black box with a gold frame, not a doorway | walk |
| 7 | Floor plan fills only ~40% of the frame in the overview | bird's-eye |
| 8 | Labels touch (VIP 1/VIP 2); bobble heads cover BAR, DJ and zones | bird's-eye |
| 9 | Phones: plan cropped, labels cut off ("ICE", "DINNER / BU…"), heads cover ~1/5 of screen | bird's-eye, phone |
| 10 | D-pad covers the Bar / Dance floor buttons | phone |
| 11 | Zone buttons wrap into 3 rows (~30% of the map height) | phone |
| 12 | Start card shows keyboard/mouse instructions and touches the frame edges | phone |
| 13 | Peeking faces pop up on top of the map | phone |
| 14 | Swipes over the map move the camera instead of the page (scroll trap) | phone |
| 15 | Heavy: ~12 point lights + shadows, 900 CPU snowflakes, ~200 tile materials, CSS labels every frame | perf |

**Decisions (11 Dec)**
| Topic | Decision |
|---|---|
| First view | A short (~5 s), skippable automatic fly-through over the floor that lands at the entrance in walk mode |
| Look | Neon party, but lit: coloured walls with neon trims, low ceiling with string lights, calmer dance tiles, proper doorway at the entrance |
| Phone movement | Virtual joystick bottom-left to walk + swipe anywhere to look + tap floor to walk there (d-pad removed) |
| Heads & labels | Heads shrink when zoomed out; short labels on phones ("VIP 1"); labels hide when overlapping or behind walls |
| Zone buttons (phone) | One horizontally swipeable row |
| Phones | Preview card in the page → tap → fullscreen map with close button (no scroll trap) |
| Desktop | Map stays in the page + ⛶ fullscreen button |
| Quality | Auto High/Low from device + frame rate, with a small "Graphics: High/Low" switch |

**Build steps**
1. Bug fixes: bird's-eye mode switch (#1), better stand spots (dance floor, others) (#3), clamp frame dt.
2. Labels: hide when blocked by a wall (raycast), overlap culling, short names on narrow screens, heads scale with zoom.
3. Look: lit wall materials + neon trims, ceiling with string lights (hidden in bird's-eye), dance-tile glow toned down, real entrance doorway.
4. Overview camera fits the whole floor to the frame (portrait vs landscape aware).
5. Intro fly-through (skip button, plays once per visit, respects reduced motion).
6. Phones: preview card → fullscreen overlay, joystick + swipe look, swipeable zone row, touch-specific start card, no peeking faces while the map is open.
7. Desktop: ⛶ fullscreen button (Fullscreen API, Esc to exit).
8. Performance: quality tiers (Low: no shadows, 2–3 lights, ~250 snowflakes with GPU-side animation, pixel ratio 1–1.5, shared tile materials); auto switch on low FPS; render only when the map is visible/open.

### Phase 4: IT quiz hunt + leaderboard
**Front end done (11 Dec), works offline/local-only:**
- `quiz/questions.js`: 30 questions in 6 rounds (opens Sat 12, Mon 14 … Fri 18 Dec, 00:00 +05:30), schedule,
  points (100/200/300) + up to 50 speed bonus (full under 5 s, zero after 30 s). Edit questions there.
- 3D map: one glowing beam + "?" per spot (17 spots in `SPOTS`, colour = level); walk into it or tap it,
  or pick it in the progress panel ("→ go" glides there). Answered = ✓ / ✗ badge.
- Pop-up (keys 1–4, Esc), progress panel (🧠 HUD in the map), "IT Quiz Hunt" section (#quiz) with round status.
- Test every round now: open the site with `?quiz=preview` (separate storage, never counts).
- ⚠ Until the backend exists: scores are saved only in the player's browser and the answers are in the page source.

**Still to do (needs Azure):**
- Glowing "?" markers placed around the 3D map (bar, DJ, VIP rooms, tree…). Walk to one to open its question.
- Daily rounds: each day a new set of 5 questions unlocks (e.g. 13–18 Dec = 6 rounds, 30 questions).
  Earlier rounds stay playable until the leaderboard closes.
- Scoring: points by difficulty (easy/medium/hard) + small speed bonus; one answer per question.
- Fair play: answers stay on the server only (never in the page source); the server checks answers,
  records the time and refuses repeats; everything closes at **18 Dec 2026 5:00 PM +05:30**.
- Azure Functions (in SWA `/api`): `GET /api/round`, `POST /api/answer`, `GET /api/leaderboard`,
  data in Azure Table Storage (pennies/month at most).
- Leaderboard section on the page (top 10 + "your rank"), plus an organiser-only view for picking winners.
- Move the answers + notes from `quiz/questions.js` to `api/questions.json` (server only); the page then asks
  `/api/answer` instead of checking locally (`choose()` in the Quiz engine is the one place to change).

### Round-3 build (decided + built 11 Dec)
- [x] Removed: photo band ("Evidence from the archives") and the peeking faces.
- [x] 3D map: club lights (`clubLights`, `clubUpdate`; real SpotLights only on High) (moving coloured spots + disco-ball sparkles) on the dance floor and DJ, warm light in dining/sitting, rest dimmer.
- [x] Cartoon office-buddy characters (no real faces): walk the routes, dance, sit, sleep in the resting area.
- [x] Washroom gag (`washUpdate`) (office-safe cartoon): a character inside jumps, turns away, covers up and blushes, "Occupied! 🙈 Knock first!", player is nudged back out.
- [x] Decor: canvas pictures + "December 2026" calendars (18th circled), flower vases, potted plants, balloons, rugs; glasses + plates on every table, bar and buffet (instanced); washrooms with tiled floor, toilets in stalls, sinks + mirrors.
- [x] More realistic people: human proportions, collars/buttons/belts for men, dresses + heels for women, hair styles, beards, glasses, drinks in hand; merged meshes keep it phone-friendly.
- [x] Packed floor plan: no gaps between rooms or between rooms and the outer walls (26 x 33 m instead of 33 x 46 m); bar and dinner room kept in their original places. Shared walls are built once.
- [x] VIP rooms all the same size, each with an office desk, laptop, lamp and office chair; VIP 1 has a big smart TV on the wall. VIP, dinner and bar walls are frosted glass with aluminium frames; the bar is now a room with a door.
- [x] Named party characters (`people/characters.js`): 15 office buddies with their own look, home spot, habit and lines; they wander (washroom, buffet, bar, dance floor, tree selfie, VIP rooms, visiting friends), chat silently among themselves; walk up and press T (or tap) to talk to someone in a game-style talk box with reply choices. VIP 1 TV shows BOSS's video meeting. [ ] Add the ladies (dress code black & red).
- [x] Quiz rewritten: simpler questions + "DB Review" questions from the themes of our DB repo commits (SARGability, usp_ prefix, INNER JOIN, NOCOUNT, XACT_ABORT, SELECT *, PRINT, heaps); no internal object names. Options are shuffled per question.
- [x] Personal greeting: `?to=Name` (kept for the visit). [ ] Music toggle (needs the MP3), [ ] directions button (needs the Maps link).
- Leaderboard: Azure SWA + Microsoft login (Phase 0 + Phase 4 backend).

### Phase 5: Fun extras
- Music toggle using your MP3 (off by default, remembers the choice), small sound effects.
- Personalised greeting: after login, "Hey <first name>, you're invited!"; also `?to=Name` links for
  people who just open the invite without logging in.

## Needed from you
- [ ] Azure subscription / resource group I can deploy to (or you run the create step)
- [ ] A GitHub repo (or permission to create one) for the deploy
- [ ] Company email domain allowed to play (e.g. `@company.lk`)
- [ ] Google Maps link to the Nugegoda office
- [ ] MP3 file for the music
- [ ] Number of prize winners (top 3? daily winner + overall?) and organiser accounts for the admin view
- [ ] Review of the drafted quiz questions

## Suggested timeline
| Day | Work |
|---|---|
| 11–12 Dec | Phase 0 + 1 + 2 → site goes live, share the link |
| 12–13 Dec | Phase 3 + Phase 4 backend and questions; you review questions |
| Sat 12 Dec | Game launches with Round 1 (dates are in `quiz/questions.js`; shift them if hosting is later) |
| 14–15 Dec | Phase 5 + polish based on feedback |
| 18 Dec 5:00 PM | Leaderboard closes → winners announced at the party |
