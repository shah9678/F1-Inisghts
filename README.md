# APEX · F1 Telemetry

A live Formula 1 timing, strategy and telemetry dashboard built in **React + Vite**, powered entirely by the free [OpenF1 API](https://openf1.org). No backend, no API key, no database — every number is fetched live in the browser and rendered as broadcast-style graphics.

> Independent project. Not affiliated with, endorsed by, or connected to Formula 1, the FIA, or any team. “F1” and “FORMULA 1” are trademarks of Formula One Licensing BV.

---

## Features

| Page | What it does |
|------|--------------|
| **Dashboard** | Season hero with the latest round, its podium, and quick stats. |
| **Calendar** | Every round of a season; click a Grand Prix to open it. |
| **Race detail** | Five tabs per session: **Timing tower**, **Position battle** chart, **Tyre strategy** Gantt, **Pace** (lap-time traces), and **Weather** (air/track temps). |
| **Grid** | Driver gallery grouped by team, with headshots and live team colours. |
| **Pace lab** | Gap-to-pole bar chart plus fastest-lap and top-speed leaderboards for any session. |
| **Standings** | Drivers’ and constructors’ championships, tallied live from every race and sprint result. |

The signature view is the **position-battle graph** — the classic order-changes chart, forward-filled and step-plotted from OpenF1’s `position` feed, with each line in its real team colour and tap-to-isolate legend chips.

---

## Quick start

Requires **Node.js 18+**.

```bash
npm install
npm run dev      # starts Vite on http://localhost:5173
```

Build and preview a production bundle:

```bash
npm run build
npm run preview
```

That’s it — there’s nothing else to configure. The app talks directly to `https://api.openf1.org/v1`, which is public and CORS-enabled.

---

## Deploying

It’s a static single-page app, so it deploys anywhere that serves static files (Vercel, Netlify, Cloudflare Pages, GitHub Pages, S3…).

```bash
npm run build    # outputs to /dist
```

Because it uses client-side routing, configure your host to rewrite all paths to `index.html`:

- **Vercel** — `vercel.json` is included.
- **Netlify** — `public/_redirects` is included.
- **Other hosts** — add a catch-all rewrite to `/index.html`, or switch `BrowserRouter` to `HashRouter` in `src/main.jsx`.

---

## Project structure

```
apex-f1/
├─ index.html              # fonts + mount point
├─ vite.config.js
├─ vercel.json             # SPA rewrite (Vercel)
├─ public/_redirects       # SPA rewrite (Netlify)
└─ src/
   ├─ main.jsx             # entry + router
   ├─ App.jsx              # routes
   ├─ index.css            # the whole design system
   ├─ api/openf1.js        # OpenF1 client (cached) + helpers
   ├─ hooks/
   │  ├─ useApi.js         # declarative fetch + progress action
   │  └─ useGoToRace.js    # resolve a meeting → its race session
   ├─ lib/
   │  ├─ format.js         # lap times, gaps, flags, team colours
   │  └─ positions.js      # builds the position-battle series
   ├─ components/          # Layout, Sidebar, States, widgets, icons
   └─ pages/               # Dashboard, Calendar, RaceDetail, Drivers,
                           # Standings, Telemetry, About, NotFound
```

---

## Design notes

- **Palette** — carbon `#0B0B10`, F1 asphalt `#15151E`, signal red `#E10600`, with **team colours pulled live from the API** as the real accent variety.
- **Type** — *Chakra Petch* (display / instrument feel), *JetBrains Mono* (timing data, the way broadcast towers are set), *Inter* (body).
- The timing tower uses monospaced gaps and a team-colour bar per row, the way you see it on TV.

---

## How the data works

`src/api/openf1.js` wraps each OpenF1 endpoint (`sessions`, `meetings`, `drivers`, `laps`, `position`, `stints`, `pit`, `weather`, `session_result`, …) and caches responses in memory for the session so repeat views are instant. A small `mapLimit` runner keeps season-wide queries (like standings) from hammering the API.

A few practical notes:

- OpenF1 covers **2023 onward**; older seasons return empty.
- `session_result` is richest for recent rounds — the timing tower falls back to deriving final order from the `position` feed when results aren’t available.
- OpenF1 occasionally rate-limits (HTTP 429). The client surfaces a readable message and you can retry.

---

## Ideas for where to take it next

- A driver detail page with per-lap sector deltas and a full `car_data` telemetry trace (speed / throttle / brake / gear).
- Head-to-head qualifying comparisons between teammates.
- Live polling during a session in progress (`meeting_key=latest`, `session_key=latest`).
- Caching to `localStorage` / a service worker for offline review.

---

## License

MIT — do whatever you like with it. Data © their respective providers via OpenF1.
