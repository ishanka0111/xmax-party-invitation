# IT Blast — Year-End Christmas Party 2026 (3D invite site)

A funny one-page invitation website with a 3D office party scene built with Three.js.

## Run it

- **Quickest:** double-click `index.html` (needs internet for Three.js + Google Fonts).
- **Recommended (dev):** from this folder run `npx serve .` and open the URL it prints,
  or use the VS Code **Live Server** extension.

## What's inside

```
index.html            page + all JavaScript (Three.js scene, countdown, confetti, peekaboo heads)
style.css             all styles
assets/team.jpg       team Santa photo
assets/faces/*.png    round "bobble head" stickers cut from the photo
                      (champagne, sleepy, floor, chill)
```

## Party details shown on the site

- Fri 18 December 2026, from the evening (countdown targets 6:00 PM, Asia/Colombo)
- Nugegoda IT Premises
- Fun games · Unlimited food · Unlimited drinks · Gifts for game winners
- Dress code: Men black & blue · Women black & red

## Next steps

1. The 3D room follows the Figma **Office Plan**. To move or resize an area, edit the
   `PLAN` array at the top of the 3D code in `index.html` (numbers are Figma plan pixels).
2. Wire the **RSVP** button to a real form/back end (currently confetti only).
3. Deploy (e.g. Azure Static Web Apps, GitHub Pages or an internal IIS site).
