# IT Blast — Year-End Christmas Party 2026 (3D invite site)

A funny one-page invitation website with a walkable 3D office party, an IT Quiz Hunt and a shared leaderboard.
Party: Fri 18 Dec 2026, from 6:30 PM, Nugegoda IT Premises.

- Live: https://xmax-party-invitation.vercel.app/
- Repo: https://github.com/ishanka0111/xmax-party-invitation (the old `Sanjula39/xmax-party-invitation` is no longer live).
  Moving an old clone over: `git remote set-url origin https://github.com/ishanka0111/xmax-party-invitation.git` then `git pull`.

## Run it locally

```powershell
powershell -ExecutionPolicy Bypass -File tools\serve.ps1
```

Open http://localhost:8765 (the script also prints a LAN address for testing on a phone on the same WiFi).
Any static server works too (VS Code **Live Server**, `npx serve .`). Opening `index.html` straight from disk shows
the page, but the 3D map needs a server.

Locally there is no API, so the quiz runs **offline**: questions come from `api/_quiz.js` and scores stay in that
browser. Add `?quiz=preview` to play every round now: http://localhost:8765/?quiz=preview

## Files and owners

One owner per file keeps merge conflicts away. Ask the owner before changing someone else's file.

| File | What | Owner |
|---|---|---|
| `index.html`, `style.css`, `js/page.js` | The website: sections, styles, countdown, quiz pop-ups, leaderboard, music | Sanjula |
| `people/characters.js` | Party characters + their dialog lines | Anurudda |
| `api/_quiz.js` | Quiz questions, answers and schedule | Anurudda |
| `map/map.js` | The 3D map | Ishanka |
| `people/models/`, `people/blender/` | Realistic people (Blender models + scripts) | Ishanka |
| `api/*.js` (except `_quiz.js`), `vercel.json` | Quiz API on Vercel | Ishanka |

## Git

1. `git pull origin main`, then work on your own branch (`dev-<name>` or `feature/<thing>`).
2. Push the branch and open a Pull Request into `main`. Vercel posts a preview link on every PR: test there.
3. Someone else reviews and merges. Pull `main` every morning.

## Hosting: Vercel + Upstash Redis

- Vercel serves the static files and runs `api/*.js` as serverless functions (plain Node, no npm packages).
- Upstash Redis stores the answers and the leaderboard (free tier, added from Vercel's Marketplace).

One-time setup:

1. Sign in to https://vercel.com with GitHub → **Add New → Project** → import this repo. Framework preset **Other**,
   no build command, output directory = root. Deploy.
2. Project → **Storage** (or Marketplace) → **Upstash → Redis** → create a free database and connect it to the
   project. That adds `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` (or `KV_REST_API_URL` / `KV_REST_API_TOKEN`).
3. Project → Settings → Environment Variables → add `QUIZ_PREVIEW_KEY` = any secret word (only the team knows it).
4. Redeploy. Every push to `main` goes live; every PR gets its own preview URL.

### Quiz API

| Endpoint | Does |
|---|---|
| `GET /api/quiz?player=<id>` | All cards (id, round, spot, level), question text only for open rounds, never answers |
| `POST /api/open` | Marks when a card was opened (for the speed bonus) |
| `POST /api/answer` | Checks the answer on the server, stores it once, adds the points |
| `GET /api/leaderboard?player=<id>` | Top 10 + your rank |
| `POST /api/login` | Name + 4-digit PIN → your player (same score on every device). Forgotten PIN: in the Upstash console `HDEL acct "<name in small letters>"`, then pick a new one; the score stays |

- Rounds unlock at 00:00 Sri Lanka time on their date (`api/_quiz.js`); everything closes Fri 18 Dec 5:00 PM.
- Players get a random id in their browser + the name they type. One try per question.
- Test the live quiz before it opens: `https://<site>/?quiz=preview&key=<QUIZ_PREVIEW_KEY>` (answers are checked
  but never stored). On Vercel preview deployments `?quiz=preview` needs no key.
- Picking winners: the leaderboard on the site, or the Upstash console (`lb` = points, `names` = names).
- After the party: delete the Upstash database.

## Quiz secrets

The repo is public, so the questions and answers of round 2 are locked in `api/_secret.js`. `tools\secret.ps1` makes it from `tools/quiz-secret.json` (not in the repo) and puts the key in the clipboard the first time. In Vercel: Settings > Environment Variables > `QUIZ_SECRET_KEY`, then deploy. `/api/quiz` shows `"locked":true` when the key is missing or wrong.
