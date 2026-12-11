# Project context for Claude Code

Funny 3D invitation website for the **IT Blast Year-End Christmas Party 2026** (office party).
Owner: Sanjula (software engineer, .NET / Angular / Azure).

## Event facts (do not change unless told)
- Friday 18 December 2026, from the evening onwards (countdown: 2026-12-18T18:00:00+05:30)
- Venue: Nugegoda IT Premises (the office)
- Highlights: Fun games, Unlimited food, Unlimited drinks, Gifts for game winners
- Dress code: Men black & blue; Women black & red
- Tagline sticker: "It's a Friday night!"

## Tech
- Plain static site, no build step: `index.html` (inline ES module) + `style.css`.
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
  appear randomly: bobbing in the 3D scene, stickers on cards, peeking from screen edges.

## Page structure
1. Hero: team Santa photo (assets/team.jpg) + neon title, nav with a highlighted "3D Map" item.
2. Details + countdown. 3. **3D Map section (#map)** — the Three.js scene lives in `.map-frame`.
   Two modes in the 3D map:
   - **walk (default, game-style):** first person at eye height 1.65, starts inside the entrance
     (START). ↑/W ↓/S walk, ←/→ (or Q/E) turn, A/D strafe, Shift run, mouse drag = look,
     click floor = walk there, click a far room / zone button = glide to its stand spot (`standFor`).
     Collisions: `buildColliders()` collects every BoxGeometry mesh that touches the floor and is
     ≥0.8 tall (walls, counters, DJ booth…) + the tree; rooms are entered through their door gaps.
     Top-left label shows where you are (`zoneAt`). Phones get an on-screen d-pad.
   - **map (bird's-eye):** MapControls, floor stays flat, tilt limited, target clamped to floor.
   A start card ("Enter the party") covers the map until clicked (gives keyboard focus).
4. What's on, Legends, photo band, Dress code, RSVP.

## 3D scene — built from the Figma "Office Plan"
Source: Figma file "Office Plan" (A4 frame, 595 x 842 plan px).
The layout lives in the `PLAN` array in index.html (one entry per area, in plan px:
x, y, w, h + a `type`). `toW()` turns plan px into world units (K = 0.055), same orientation
as the drawing: plan top = back of the room, plan bottom (washrooms) = nearest the camera.
Overview camera sits off to the right so the hero title can live on the left.
Areas: entrance (block at top-left, door on the left wall, y≈95), VIP rooms 1–4, dinner / buffet area, bar, sitting area,
dance floor, DJ, resting area, male + ladies washrooms. Christmas tree at TREE_AT.
VIP rooms 1–4 and the Dinner / Buffet area are closed rooms (full walls, one door: `door`
'z+' front, 'x+' right, 'x-' left). Christmas tree sits between Dinner/Buffet and the dance
floor (TREE_AT). `ROUTES` = guest walking paths (moving gold arrows). `PARTITION_Y` = wall
that separates the resting area + washrooms from the main hall (door gaps in PARTITION_GAPS).
Each `type` has a builder in `builders` (vip, dining, bar, sitting, dance, dj, resting, wash).
Camera presets are in `VIEWS`; zone buttons in the hero use the same keys.
To move or resize an area: edit its numbers in PLAN (same units as the Figma frame).

## Later
- RSVP button → real form (currently confetti + toast only).
- Deployment target to be decided (Azure Static Web Apps / internal IIS).
