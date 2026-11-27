# World Market Clock

**World Market Clock** is a static website that shows 18 cash-equity market sessions on one 24-hour dial.

The face is an original SVG clock: **24** sits at the top, concentric arcs mark each session, and the arcs turn **sky blue when a market is open** and **gray when it is closed** (weekend, holiday, or outside regular hours). Yellow wedges mark high-activity overlap hours in UTC. A digital time pill under the dial shows the selected display time.

The display time zone can be a **city** (IANA time zone, so daylight saving is applied automatically) or a fixed **UTC offset** (UTC−12 through UTC+14, including :30 and :45 offsets). Cities in the picker include Bangkok, Tokyo, Hong Kong, Shanghai, Singapore, Sydney, Wellington, Mumbai, Dubai, Moscow, Johannesburg, Frankfurt, London, New York, Chicago, Los Angeles, UTC, Riyadh, Zurich, São Paulo, and Toronto.

A “show markets” list colours each name open or closed. Optional mini clocks show one market’s local time and its session arc. Light and Dark use the **Sky** palette; theme, time zone, and mini-clock choices are remembered in the browser. Holiday coverage: 2026 only. There is no countdown, and sessions are drawn as a single open block with no lunch gap.

Live site: [https://aon9669.github.io/world-market-clock/](https://aon9669.github.io/world-market-clock/)

## Run locally

```bash
npm ci
npm run dev
```

## Test and build

```bash
npm test
npm run build
BASE_PATH=/world-market-clock/ npm run build
npm run check:branding
npm run test:visual
```

`npm test` runs the deterministic Vitest suite (no browser required). `npm run test:visual` runs the Playwright comparison. It starts a local preview, checks the frozen-time face (geometry, open/closed state, hand angles, and Sky colours), and skips cleanly if optional fixture screenshots are not present. Install a Chromium build for Playwright first if you have not already (`npx playwright install chromium`).

A production build with `BASE_PATH=/world-market-clock/` prefixes asset URLs so the site works under the GitHub Pages project path.

## Deploy updates

Push to the `main` branch of [aon9669/world-market-clock](https://github.com/aon9669/world-market-clock). The GitHub Actions workflow in `.github/workflows/pages.yml` installs dependencies, runs `npm test` and `npm run check:branding`, builds with `BASE_PATH=/world-market-clock/`, and deploys the `dist/` output to GitHub Pages. The workflow can also be started by hand from the Actions tab. This project uses no paid services: no custom domain, paid fonts, paid APIs, or analytics.

Before the first deploy, the repository’s GitHub Pages **Source** must be set to **GitHub Actions** (Settings → Pages), and a current Node.js LTS release is needed to build locally.

## Holidays

Holiday dates live in `src/session/holidays.json` as a year-keyed map of ISO local dates per market id. This release ships **2026 only**. In other years, markets follow weekends and session hours until that year is added.

To add a year, append a `"2027": { ... }` (or later) object with official exchange holiday dates for each of the 18 market ids. The holiday provider reads any year keys in that file; session-math code does not need to change.

## License

All rights reserved.
