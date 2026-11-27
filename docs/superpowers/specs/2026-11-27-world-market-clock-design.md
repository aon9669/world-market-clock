# World Market Clock — Design Spec

**Date:** 2026-11-27  
**Product name:** World Market Clock  
**Status:** design, pending the project review  
**Build location:** a local project directory.
**Reference (study only, do not ship):** a public 24-hour market-hours clock. Its name, domain, logo, copyright line, and bitmap/SVG artwork must not appear in the product or the product repository.  
**Research inputs:** `the research notes` §§2–5 and §8, reference screenshots under `the research notes`, and source study of the live site. This spec supersedes the open questions in PLAN.md §7 with the project answers below.

---

## 0. Decisions (locked)

1. **Name:** "World Market Clock" is the page title and the only mark in the centre of the dial. It is our own simple text mark. No reference name, logo, artwork, or domain.
2. **Scope v1:** core only — 24-hour clock face, market list with open/closed, mini clocks, settings (timezone and the rest of the core settings), light/dark, persistence. No calendar, charts, news, or sentiment.
3. **Hosting:** local on the build machine at `the project directory`, and also published for free on GitHub Pages. Static Vite + TypeScript build. Base path configurable. No paid services, domains, fonts, or APIs.
4. **Holidays:** a hand-edited, year-keyed data file. v1 ships the complete **2026** list in §4.5. **2027 is not shipped** in this version: official 2027 calendars were not verified exchange-by-exchange for this spec. The file format and `HolidayProvider` already accept more years, so 2027 is a data-only follow-up. The README must state coverage is 2026 only.
5. **Lunch breaks:** none. Each regular session is one continuous open block from local open to local close. (This matches the reference site's open/closed math, which does not close a market for lunch.)
6. **Countdown:** none. The UI does not show time remaining until the next open or close.

---

## 1. Goal

Ship a static website whose 24-hour market watch **looks and behaves like** the studied reference clock, under our own name:

- One circular 24-hour face for **18** cash-equity sessions.
- Concentric session arcs that turn **sky blue when open** and **gray when closed**.
- A 24-hour hour hand plus ordinary minute and second hands, a digital timezone + time pill, light and dark clock themes, a display-timezone picker, an open/closed market list, and optional per-market mini clocks.
- Correct open/closed status including weekends, DST (via IANA time zones), and the 2026 holiday list.
- Free to run and host: device clock only, no backend, no paid data.

It is **not** a clone of the reference marketing site.

---

## 2. Scope and non-goals

### 2.1 In scope (v1)

- The main 24-hour clock, recreated as **original SVG** (same geometry and colours, no copied bitmaps).
- Market list (“show markets”) with 18 names, coloured open/closed. No countdown.
- Mini clocks for any subset of the 18 markets, with persistence.
- Settings: display timezone (full UTC−12…UTC+14 offset list, including :30 and :45), light/dark theme, mini-clock picker.
- Persistence of theme, timezone, and mini-clock selection in `localStorage`.
- Mint overlap wedges on the face, using the UTC windows in §5.4.
- A short “How it works” panel written in our own words (sessions, orange = open, yellow = high-activity overlap). No extra site sections.
- Unit tests for session math (injectable `now`) and a frozen-time visual check against the reference screenshots (centre name masked).
- README: install, test, run, edit holidays, and publish to GitHub Pages.
- GitHub Actions workflow that builds the static site and deploys to GitHub Pages.

### 2.2 Out of scope (v1)

- Economic calendar, holidays calendar UI, interest-rate calendar.
- Charts, supercharts, heatmaps, live quotes, technical / sentiment widgets (TradingView, Investing, Dukascopy, or other).
- News, reviews, EUR/USD analysis, “what changed” teasers.
- Donate, shop, ads, tracking, affiliate links, broker or order flow.
- Native apps, alerts, sounds, notifications.
- A 12-hour time format option (always 24-hour, matching the reference).
- A separate rollover / settlement line or label (the bezel already has a **22** numeral).
- Per-market trading-hours or holiday schedule pages.
- A hamburger sidebar of tools. v1 chrome is: title, settings gear, clock, time pill, “show markets”, “How it works”, mini clocks.
- Custom domain, paid font, paid time API, or any other paid service.
- Hooking a live official holiday API (the **interface** is designed in §3.2 so v2 can add it; v2 is out of scope).
- Lunch-break gaps in arcs or in open/closed status.

### 2.3 Legal / branding (always on)

Generic behaviour is fine to reimplement: a 24-hour dial, session arcs, open/closed colouring, timezone rotation, DST, weekends, holidays, overlap windows, light/dark, mini clocks, settings.

**Must not** appear in the product repo, page title, UI, comments, or commit messages: the reference product name, stylizations of that name, its domain, logo, copyright line, or any of its PNG/SVG/font assets. Do not copy text from its About pages verbatim. “How it works” is rewritten in our words. Visual tests may read reference screenshots from a path **outside** the product tree (or a clearly gitignored local fixture); those files must not be committed to `the project directory`.

---

## 3. Architecture

The app is a static Vite + TypeScript SPA. No backend. No required network calls at runtime. The only time source is the device clock, reached only through an injectable clock port.

Units have one purpose each and talk through small interfaces. Session math never imports the DOM. The SVG renderer never decides whether a market is open.

```
                    ┌──────────────────┐
                    │  clockPort.now() │  injectable; default Date.now
                    └────────┬─────────┘
                             │
              ┌──────────────┼──────────────┐
              v              v              v
     ┌────────────────┐  ┌────────────┐  ┌──────────────┐
     │ HolidayProvider│  │ session    │  │ settings /   │
     │ (interface)    │─▷│ math       │  │ persistence  │
     └────────────────┘  │ (pure)     │  └──────┬───────┘
                         └──────┬─────┘         │
                                │ status,       │ theme, offset,
                                │ angles        │ mini-clock ids
                                v               v
                         ┌──────────────────────────┐
                         │ SVG clock renderer       │
                         └────────────┬─────────────┘
                                      │
                    ┌─────────────────┼─────────────────┐
                    v                 v                 v
             Market list         Mini clocks          Theme
             (open/closed)     (one face each)     (CSS tokens)
```

### 3.1 Session math (pure module)

**Purpose:** given a market, a holiday provider, and an instant, return open/closed status, the market's local date/time, the display-zone time, hand angles, and arc start/sweep angles.

**How to use:** all functions take an explicit `instant: Date` (or epoch ms) and a `displayOffsetMinutes: number`. They never call `Date.now()` or `new Date()` without an argument.

**Depends on:** market records (§4), `HolidayProvider`, IANA time zone data via the platform (`Intl` / `Date` with a `timeZone` option). No DOM, no storage, no SVG.

**Clock port:**

```ts
interface ClockPort {
  now(): number; // epoch milliseconds
}
```

The default implementation returns `Date.now()`. Tests inject a fixed value. The UI tick (once per second, scheduled to the next second boundary) reads `clock.now()` once per frame and passes that instant into session math and the renderer.

**DST:** each market has an IANA zone id (e.g. `America/New_York`). Offset at an instant is taken from that zone, not from a hand-coded first/last-Sunday table. Tests in §8 still assert the 2026 expected offsets in §4.3 so a platform TZ-data bug would fail the build.

**Open rule** (all must hold):

1. The market's local weekday is not in its weekend set.
2. `holidayProvider.isHoliday(marketId, localYMD)` is false.
3. Local seconds-from-midnight is **strictly between** open and close (`open < t < close`). Exact open and exact close are **closed**, matching the reference.

No lunch interval is subtracted.

### 3.2 Holiday provider (interface)

**Purpose:** answer whether a given market is on holiday on a given **local** calendar date. Hide the storage format so a later official calendar can be swapped in without touching session math.

```ts
interface LocalYmd { year: number; month: number; day: number } // month 1–12

interface HolidayProvider {
  isHoliday(marketId: string, localDate: LocalYmd): boolean;
  yearsCovered(): readonly number[];
}
```

**v1 implementation:** `StaticHolidayProvider`, constructed from a JSON (or TypeScript) data file of year-keyed ISO dates (§4.5). `isHoliday` is true only when that exact `YYYY-MM-DD` is listed for that market. If `localDate.year` is not in the file, return **false** (weekends and session hours still apply) and emit at most one `console.warn` per missing year per page load, so 2027+ does not crash.

**v2 (out of scope, interface only):** a second implementation may wrap an official calendar source and fulfil the same interface. Session math must not be changed to add that hook.

### 3.3 SVG clock renderer

**Purpose:** draw the face from already-computed geometry and status. It does not compute DST, holidays, or open/closed.

**Submodules (same unit, split files are fine):**

- `geometry` — viewBox 607×607, centre (303, 303), ring radii, `secondsToAngleDeg`, hand angles, and display-zone angle mapping `startDeg = ((utcSecondsOfDay + displayOffsetSeconds) mod 86400) / 86400 * 360`. Arcs and wedges are drawn in place with that formula; do not apply a second rotation to the whole layer.
- `face` — bezel, numerals, minute ring, radial ticks, hub cap, centre text mark “World Market Clock”.
- `arcs` — 18 session arcs, curved all-caps labels, upright-label flip (§5.3).
- `overlaps` — yellow wedges for the active UTC window(s).
- `points` — teal city dots for the cities in §5.5, placed at the display-zone angle of that city's local midnight at the injected instant (IANA offset applied).
- `hands` — hour (one revolution per 24 hours), minute, second.

**Depends on:** session-math results, theme tokens, display offset. **Does not depend on:** storage, holiday file format.

### 3.4 Market list

**Purpose:** render the 18 market names and colour them `#0B5CAD` (open) or `#475569` (closed) from session-math status. Toggle visibility from “show markets”. No countdown, no links to other product pages.

### 3.5 Mini clocks

**Purpose:** for each selected market id, render a small 24-hour SVG clock (logical face 190×190 inside a 199×220 canvas) showing **that market's local time** (not the display zone), its single session arc (sky blue/gray), digital `HH:MM:SS`, and the city name. Selecting or deselecting updates the set and persists it. Deselecting removes that mini clock.

### 3.6 Settings and persistence

**Purpose:** own the settings panel and the storage adapter.

Stored keys (string values in `localStorage`):

| Key | Values | Default |
|---|---|---|
| `wmc.theme` | `light` \| `dark` | `light` |
| `wmc.utcOffset` | offset token from §6.1, e.g. `+7`, `+5:30`, `-3:30` | browser offset at first visit, `-new Date().getTimezoneOffset()`, formatted as a token in the list; if the browser offset is not in the list, round to the nearest listed token |
| `wmc.miniClocks` | JSON array of market ids, e.g. `["london","tokyo"]` | `[]` |

*(Extended by §14: the display timezone can be either an IANA city zone stored under `wmc.timeZone` — evaluated at each tick for automatic DST — or a fixed UTC offset stored under `wmc.utcOffset`, with only one active at a time.)* When a fixed UTC offset such as `UTC+7` is active, the face stays on UTC+7 even if the viewer's country changes DST. Market DST always uses each market's IANA zone.

**Storage adapter:** `load()` / `save()` behind a narrow interface so tests can use memory. If `localStorage` throws or is missing, keep settings in memory for the session, do not crash, and do not retry in a loop. If a stored value is malformed, ignore it and use the default for that key.

Changing timezone rotates the session layer, updates the digital pill, and moves the hands to the time **in the selected offset**. It does not change any market's true open/closed status.

### 3.7 Theme

**Purpose:** expose colour tokens for light and dark (§5.7). Dark theme restyles the **clock faces** (main and mini): bezel, ground, hands, closed-arc contrast, overlap yellow. Page chrome (background, title, settings, list, time pill) stays the light gray of the reference screenshots so the product matches `clock_dark_utc7.png`. open sky blue is the same in both themes.

---

## 4. Data model

### 4.1 Market record

Each of the 18 markets has:

| Field | Meaning |
|---|---|
| `id` | stable slug, e.g. `london` |
| `city` | display city, e.g. `LONDON` |
| `venueLabel` | text before the dash, e.g. `LSE` |
| `arcLabel` | full curved label, e.g. `LSE - LONDON` |
| `ianaTz` | IANA zone id |
| `standardUtcOffsetHours` | standard (winter) offset, documentation only; runtime offset comes from `ianaTz` |
| `openSeconds` | local seconds from midnight at open |
| `closeSeconds` | local seconds from midnight at close (`openSeconds + duration`) |
| `weekend` | weekdays that are always closed, `0=Sun … 6=Sat` |
| `ring` | inner and outer radius in face pixels (§5.2) |
| `hasDot` | whether a teal meridian dot is drawn |

NYSE and NASDAQ share **one** market (`newyork`) and one arc. Euronext is not a separate arc (it coincides with LSE hours). There is no 19th “UTC” dummy market on the face.

### 4.2 Hours, weekends, IANA zones

Times are **local exchange time**. Duration is continuous (no lunch).

| # | id | Arc label | IANA zone | Std UTC | Open | Close | Weekend | DST in IANA |
|---|---|---|---|---:|---|---|---|---|
| 1 | `wellington` | NZX - WELLINGTON | `Pacific/Auckland` | +12 | 10:00 | 16:45 | Sat–Sun | last Sun Sep → first Sun Apr, +1 |
| 2 | `sydney` | ASX - SYDNEY | `Australia/Sydney` | +10 | 10:00 | 16:00 | Sat–Sun | first Sun Oct → first Sun Apr, +1 |
| 3 | `tokyo` | JPX - TOKYO | `Asia/Tokyo` | +9 | 09:00 | 15:00 | Sat–Sun | none |
| 4 | `singapore` | SGX - SINGAPORE | `Asia/Singapore` | +8 | 09:00 | 17:00 | Sat–Sun | none |
| 5 | `shanghai` | SSE - SHANGHAI | `Asia/Shanghai` | +8 | 09:30 | 15:00 | Sat–Sun | none |
| 6 | `hongkong` | HKEX - HONG KONG | `Asia/Hong_Kong` | +8 | 09:30 | 16:00 | Sat–Sun | none |
| 7 | `mumbai` | NSE - MUMBAI | `Asia/Kolkata` | +5:30 | 09:15 | 15:30 | Sat–Sun | none |
| 8 | `dubai` | DFM - DUBAI | `Asia/Dubai` | +4 | 10:00 | 14:45 | **Fri–Sat** | none |
| 9 | `moscow` | MOEX - MOSCOW | `Europe/Moscow` | +3 | 09:50 | 18:39 | Sat–Sun | none |
| 10 | `riyadh` | TADAWUL - RIYADH | `Asia/Riyadh` | +3 | 10:00 | 15:20 | **Fri–Sat** | none |
| 11 | `johannesburg` | JSE - JOHANNESBURG | `Africa/Johannesburg` | +2 | 09:00 | 17:00 | Sat–Sun | none |
| 12 | `zurich` | SIX - ZURICH | `Europe/Zurich` | +1 | 09:00 | 17:30 | Sat–Sun | last Sun Mar → last Sun Oct, +1 |
| 13 | `frankfurt` | FWB - FRANKFURT | `Europe/Berlin` | +1 | 09:00 | 17:30 | Sat–Sun | same as Zurich |
| 14 | `london` | LSE - LONDON | `Europe/London` | +0 | 08:00 | 16:25 | Sat–Sun | same EU-style as Zurich |
| 15 | `saopaulo` | BM&FBOVESPA - SÃO PAULO | `America/Sao_Paulo` | −3 | 10:00 | 16:55 | Sat–Sun | none (off since 2020) |
| 16 | `newyork` | NYSE, NASDAQ - NEW YORK | `America/New_York` | −5 | 09:30 | 16:00 | Sat–Sun | 2nd Sun Mar → 1st Sun Nov, +1 |
| 17 | `toronto` | TSX - TORONTO | `America/Toronto` | −5 | 09:30 | 16:00 | Sat–Sun | same as New York |
| 18 | `chicago` | NYSE - CHICAGO | `America/Chicago` | −6 | 08:30 | 15:00 | Sat–Sun | same as New York |

Notes:

- Moscow close **18:39** is intentional: it matches the reference (`09:50` + 31740 seconds). Do not “correct” it to 18:50 or another official figure in v1.
- Toronto's official abbreviation is TSX. Use `TSX - TORONTO` (the reference dial used the older “TSE”; we use the current official code).
- Hong Kong label is `HKEX - HONG KONG` (not the typo “HONG KOHG”).

### 4.3 Expected 2026 DST offsets (for tests)

These are what IANA should produce; tests assert them so we notice a mismatch:

| Market | January 2026 offset | July 2026 offset |
|---|---|---|
| New York, Toronto | −5 | −4 |
| Chicago | −6 | −5 |
| London, Zurich, Frankfurt | +0 / +1 / +1 | +1 / +2 / +2 |
| Sydney | +11 | +10 |
| Wellington | +13 | +12 |
| São Paulo | −3 | −3 |
| All “none” DST markets | their standard offset year-round | same |

London in January **2027** is still +0 until the last Sunday of March 2027.

### 4.4 Open/close in seconds (authoritative for tests)

| id | openSeconds | closeSeconds |
|---|---:|---:|
| wellington | 36000 | 60300 |
| sydney | 36000 | 57600 |
| tokyo | 32400 | 54000 |
| singapore | 32400 | 61200 |
| shanghai | 34200 | 54000 |
| hongkong | 34200 | 57600 |
| mumbai | 33300 | 55800 |
| dubai | 36000 | 53100 |
| moscow | 35400 | 67140 |
| riyadh | 36000 | 55200 |
| johannesburg | 32400 | 61200 |
| zurich | 32400 | 63000 |
| frankfurt | 32400 | 63000 |
| london | 28800 | 59100 |
| saopaulo | 36000 | 60900 |
| newyork | 34200 | 57600 |
| toronto | 34200 | 57600 |
| chicago | 30600 | 54000 |

### 4.5 Holidays (2026 only in v1)

Dates are the market's **local** calendar date. Format in the data file:

```json
{
  "2026": {
    "wellington": ["2026-01-01", "2026-01-02", "2026-02-06", "2026-04-03", "2026-04-06", "2026-06-01", "2026-07-10", "2026-10-26", "2026-12-25", "2026-12-28"],
    "sydney": ["2026-01-01", "2026-01-26", "2026-04-03", "2026-04-06", "2026-06-08", "2026-08-03", "2026-10-05", "2026-12-25", "2026-12-28"],
    "tokyo": ["2026-01-01", "2026-01-02", "2026-01-12", "2026-02-11", "2026-02-23", "2026-03-20", "2026-04-29", "2026-05-04", "2026-05-05", "2026-05-06", "2026-07-20", "2026-08-11", "2026-09-21", "2026-09-22", "2026-09-23", "2026-10-12", "2026-11-03", "2026-11-23", "2026-12-31"],
    "singapore": ["2026-01-01", "2026-02-16", "2026-02-17", "2026-03-20", "2026-04-03", "2026-05-01", "2026-05-27", "2026-06-01", "2026-08-10", "2026-11-09", "2026-12-25"],
    "shanghai": ["2026-01-01", "2026-02-16", "2026-02-17", "2026-02-18", "2026-02-19", "2026-02-20", "2026-04-06", "2026-05-01", "2026-05-04", "2026-05-05", "2026-06-19", "2026-09-25", "2026-10-01", "2026-10-02", "2026-10-05", "2026-10-06", "2026-10-07"],
    "dubai": ["2026-01-01", "2026-03-20", "2026-03-23", "2026-05-26", "2026-05-27", "2026-05-28", "2026-05-29", "2026-06-16", "2026-06-17", "2026-08-25", "2026-12-01", "2026-12-02", "2026-12-03"],
    "moscow": ["2026-01-01", "2026-01-02", "2026-01-05", "2026-01-06", "2026-01-07", "2026-01-08", "2026-01-09", "2026-02-23", "2026-03-09", "2026-05-01", "2026-05-11", "2026-06-12", "2026-11-04", "2026-12-31"],
    "riyadh": ["2026-02-22", "2026-03-18", "2026-03-19", "2026-03-22", "2026-03-23", "2026-05-26", "2026-05-27", "2026-05-28", "2026-05-31", "2026-09-23"],
    "johannesburg": ["2026-01-01", "2026-04-03", "2026-04-06", "2026-04-27", "2026-05-01", "2026-06-16", "2026-08-10", "2026-09-24", "2026-12-16", "2026-12-25"],
    "zurich": ["2026-01-01", "2026-01-02", "2026-04-03", "2026-04-06", "2026-05-14", "2026-05-25", "2026-12-24", "2026-12-25", "2026-12-31"],
    "frankfurt": ["2026-01-01", "2026-04-03", "2026-04-06", "2026-05-01", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-31"],
    "london": ["2026-01-01", "2026-04-03", "2026-04-06", "2026-05-04", "2026-05-25", "2026-08-31", "2026-12-25", "2026-12-28"],
    "newyork": ["2026-01-01", "2026-01-19", "2026-02-16", "2026-04-03", "2026-05-25", "2026-06-19", "2026-07-03", "2026-09-07", "2026-11-26", "2026-12-25"],
    "toronto": ["2026-01-01", "2026-02-16", "2026-04-03", "2026-05-18", "2026-07-01", "2026-08-03", "2026-09-01", "2026-09-07", "2026-10-12", "2026-12-25", "2026-12-28"],
    "chicago": ["2026-01-01", "2026-01-19", "2026-02-16", "2026-04-03", "2026-05-25", "2026-06-19", "2026-07-03", "2026-09-07", "2026-11-26", "2026-12-25"],
    "hongkong": ["2026-01-01", "2026-02-17", "2026-02-18", "2026-02-19", "2026-04-03", "2026-04-06", "2026-05-01", "2026-05-22", "2026-06-19", "2026-07-01", "2026-10-01", "2026-10-07", "2026-10-19", "2026-12-25"],
    "mumbai": ["2026-02-26", "2026-03-04", "2026-03-20", "2026-03-27", "2026-03-31", "2026-04-03", "2026-04-14", "2026-05-01", "2026-05-27", "2026-08-28", "2026-09-14", "2026-10-02", "2026-10-20", "2026-11-09", "2026-11-24", "2026-12-25"],
    "saopaulo": ["2026-01-01", "2026-02-16", "2026-02-17", "2026-02-18", "2026-04-03", "2026-04-21", "2026-05-01", "2026-06-04", "2026-07-09", "2026-09-07", "2026-10-12", "2026-11-02", "2026-11-20", "2026-12-25", "2026-12-31"]
  }
}
```

This list is the 2026 set used by the studied clock, transcribed to year-keyed ISO dates (the original file had no year field and would have reused 2026 dates in other years — we do not copy that bug).

**Coverage statement (must appear in the README):** “Holiday coverage: 2026 only. In other years, markets follow weekends and session hours until that year is added to the holiday data file.”

Adding 2027 later means appending a `"2027": { ... }` object from official exchange calendars. No code change to session math is required.

---

## 5. UI and visual spec

Reference screenshots (geometry and colour only; do not copy artwork into the product):

- `the research notes` — light face at ~10:55 Asia/Bangkok (UTC+7), Fri 27 Nov 2026
- `the research notes` — dark face, same instant
- `the research notes` — cropped mobile face
- Full-page context: `desktop_1440.png`, `desktop_1280.png`, `desktop_dark.png`, `mobile_390.png` (right-hand widgets and banners are **not** in v1)

Logical face size is **607×607 px**, centre **(303, 303)**. The SVG `viewBox` is `0 0 607 607`. The face scales to the layout widths in §5.8.

### 5.1 Bezel, ticks, hands, centre, pill

- **24-hour bezel:** dark slate ring, outer radius ~304 px, inner radius ~268 px. Numerals **24 at the top**, then **01 … 23 clockwise**.
- **Minute ring** just inside the bezel: **60** at the top, then 05, 10, … 55.
- **Radial ticks:** 24 light hour lines from a small hub out to the bezel.
- **Hands** pivot at (303, 303), redraw at least once per second:
  - Hour: one revolution per 24 hours. Angle from 12 o'clock, clockwise: `360 * (localHoursFractional / 24)` where `localHoursFractional` is hours in the **display** offset, including minutes and seconds.
  - Minute: `360 * (minutesFractional / 60)`.
  - Second: `360 * (seconds / 60)`.
  - Small circular cap at the hub, covering the hand roots.
- **Centre mark:** the text **World Market Clock** only, set in a free condensed sans, small enough to sit inside the inner rings and not collide with London's arc. No second line of copyright, no logo mark, no domain. If the phrase does not fit on one line, wrap to two or three centred lines (`World` / `Market` / `Clock`) — still plain text, no decoration.
- **Digital pill** under the face: dark rounded rectangle, text in a system stack (`Verdana, "IBM Plex Sans", ui-sans-serif, sans-serif`), pattern `UTC+7:00 10:55:04` — selected offset (always with minutes `:00`, `:30`, or `:45`) then 24-hour `HH:MM:SS` in that offset. No 12-hour toggle. No side GMT clock in v1 (the reference only showed one on very wide screens next to out-of-scope widgets).

### 5.2 Session arcs

Each market is a ~15 px thick arc. Sweep = `(closeSeconds - openSeconds) / 86400 * 360` degrees.

Draw every arc **directly in the viewBox** (do not also rotate a pre-drawn UTC layer — that would double-shift). 0° is 12 o'clock (numeral 24), clockwise. The arc starts at local open expressed in the **display** timezone:

`startDeg = ((marketOpenUtcSeconds + displayOffsetSeconds) mod 86400) / 86400 * 360`

`marketOpenUtcSeconds` is the market's local open converted to UTC seconds-of-day at that instant (IANA offset applied). The light gray disc behind the rings is a full circle and does not need to rotate. Overlap wedges use the same mapping: convert each UTC window edge to a display-zone angle and draw the wedge in place.

Open fill: **`#7CC4F2`**. Closed fill: **`#E3E6EA`**. Curved, all-caps label on the arc, form `EXCHANGE - CITY`, using the `arcLabel` values in §4.2.

**Rings, outer → inner** (radii in 607 px face units):

| r inner–outer | Markets on that ring |
|---:|---|
| 220–234 | Wellington, São Paulo, Dubai |
| 202–216 | Sydney, Chicago, Riyadh |
| 184–198 | Mumbai, Toronto |
| 164–180 | New York, Singapore |
| 147–162 | Hong Kong |
| 129–144 | Johannesburg, Shanghai |
| 111–126 | Tokyo, Moscow |
| 94–108 | Frankfurt |
| 76–90 | Zurich |
| 59–73 | London |

A light gray disc sits behind the rings (colours in §5.7).

### 5.3 Upright labels

When the midpoint of an arc, after timezone rotation, lies in the lower half of the dial (angles 90° inclusive to 270° exclusive, measured clockwise from 12 o'clock), flip the label so it reads upright. This replaces the reference site's per-city upside-down bitmap folders with one geometric rule, which is testable.

### 5.4 Overlap wedges

yellow wedges are drawn **under** the arcs when the current **UTC** time of day (from the injected instant, not the display zone) falls in these windows. Bounds are exclusive, matching the reference:

| Zone | UTC window | When |
|---|---|---|
| 1 | 00:00–02:00 | always |
| 2 | 07:00–11:00 | always |
| 3 | 12:30–17:00 | always |
| 4 | 19:00–20:00 | New York DST **on** |
| 4 + 5 | 19:00–21:00 | New York DST **off** |

“NY DST on” means `America/New_York` is in daylight time at that instant. Wedges use the light or dark yellow token. They rotate with the display timezone so they stay on the correct UTC hours of the bezel.

### 5.5 City dots

Teal dots (`#18C8A0`) mark meridians for: Wellington, Sydney, Singapore, Hong Kong, Shanghai, Tokyo, Riyadh, London, New York. No other city gets a dot in v1. Place one dot per listed city at a shared radius of 85 px from the centre, at the display-zone angle of that city's local midnight (00:00 local at the injected instant, IANA offset applied). Dots are decorative; acceptance does not require pixel-identical positions to the reference bitmaps, and v1 does not copy those bitmaps or require their extra guide lines.

### 5.6 Layout chrome (v1)

- **Title** above the face: “World Market Clock”.
- **Settings gear** (top right of the clock block) opens a panel: timezone list (§6.1), Light / Dark, and the mini-clock checkboxes (“show market clocks”) for the 18 cities.
- Under the face, one row: “show markets” (toggles the list) · time pill · “How it works” (a short panel or modal in our own words).
- Mini clocks, if any are selected, appear above or immediately around the main face as a wrapping row, similar in role to the reference (small clocks, close control to clear them).
- No hamburger, no right-hand widget column, no donate banners, no analysis CTA, no Superchart.

### 5.7 Colours

| Token | Light | Dark (clock face) |
|---|---|---|
| Page background | `#FFFFFF` | `#0B1220` |
| Clock ground / face fill | `#FFFFFF` | `#0B1220` |
| Bezel | `#1F3A5F` | `#0F1E33` |
| Disc behind rings | `#F4F7FA` | `#111C2E` |
| Hour and minute hands | `#1F3A5F` | `#F8FAFC` |
| Second hand | `#0C4A6E` | `#38BDF8` |
| Open arc | `#7CC4F2` | `#93D2FA` |
| Closed arc | `#E3E6EA` | `#475060` |
| Overlap wedge | `#FDE68A` | `#FCD34D` |
| City dots | `#18C8A0` | `#18C8A0` |
| Time pill background | `#1F3A5F` | `#162944` |
| Time pill text | `#FFFFFF` | `#F8FAFC` |
| Market list open | `#0B5CAD` | `#93D2FA` |
| Market list closed | `#475569` | `#94A3B8` |
| Title / chrome text | `#1E293B` | `#E2E8F0` |

Fonts: free only (system stack plus an SIL/OFL face such as **IBM Plex Sans** or **Inter** for UI and arc labels). Do not use or embed the reference site's “Cleanvertising” font.

### 5.8 Responsive layout

Clock width versus viewport, following the studied CSS:

| Viewport | Face width |
|---|---|
| default (desktop) | ~570 px |
| ≤1069 px | 65% of the clock column |
| ≤760 px | 80% |
| ≤675 px | 90% |
| ≤538 px | 100% of the column, with horizontal padding so the face is not clipped |

At **390 px** wide: single column; gear remains reachable; time pill remains readable; the face is not clipped (layout intent of `clock_mobile_utc7.png`, without the reference title or out-of-scope banners). Mini clocks, when selected, wrap (two per row is acceptable at 390 px).

### 5.9 Mini clock visuals

Logical canvas 199×220, face centred near (95, 95), face diameter ~190. 24-hour bezel, one session arc for that market, hands in the market's local time, digital `HH:MM:SS` and city name under the face in `chromeText` (`#1E293B` in light mode, `#E2E8F0` in dark mode) at ~11 pt. Theme tokens follow §5.7. Update at least once per second.

---

## 6. Settings details

### 6.1 Timezone list (complete)

The picker lists every token below, shown as `UTC−12`, `UTC−9:30`, `UTC+0`, `UTC+5:45`, etc. Selecting one sets `wmc.utcOffset` and redraws.

`−12, −11, −10, −9:30, −9, −8, −7, −6, −5, −4, −3:30, −3, −2, −1, +0, +1, +2, +3, +3:30, +4, +4:30, +5, +5:30, +5:45, +6, +6:30, +7, +8, +8:30, +8:45, +9, +9:30, +10, +10:30, +11, +12, +12:45, +13, +14`

### 6.2 Defaults

On first visit: theme light; timezone = browser offset mapped onto §6.1; no mini clocks. After that, stored values win (unless invalid, see §7).

---

## 7. Error handling

| Situation | Behaviour |
|---|---|
| `localStorage` missing or throws | Keep settings in memory for the session. Do not crash. Do not loop on writes. |
| Malformed stored theme, offset, or mini-clock JSON | Drop that key, use its default, continue. |
| Unknown market id in `wmc.miniClocks` | Ignore that id. |
| Holiday year not in the data file | `isHoliday` is false; one console warning per missing year per load. Session hours and weekends still apply. |
| Platform lacks an IANA zone | Build/tests run on Node with IANA data. If a zone were missing at runtime (should not happen on modern browsers), treat the market as its standard offset and `console.warn` once — do not crash. |
| Tick delay / background tab | Next tick resyncs from `clock.now()`; hands jump to the correct time rather than drifting. |
| No network | Required. The built site works offline after load. No time API, no font CDN that is required for layout (self-host or system fonts). |

User-visible failures, if any, are one short plain sentence. No stack traces in the UI.

---

## 8. Testing strategy

Tests run with `npm test` (Vitest for unit tests). No network. Time is always injected.

### 8.1 Unit tests — session math

Use fixed instants, including both sides of DST and holidays:

- Open/closed on a normal Wednesday in **June 2026** and a normal Wednesday in **December 2026** for every market: open strictly between local open and close; closed at exact open, exact close, 1 s before open, and 1 s after close.
- All 18 open/close pairs match §4.4 (including London 16:25, Moscow 09:50–18:39, Dubai 14:45, São Paulo 16:55, Chicago 08:30–15:00).
- Dubai and Riyadh closed Friday and Saturday, open Sunday if not a holiday. Other markets closed Saturday and Sunday, open Monday if not a holiday.
- DST versus IANA, as in acceptance B4.
- Every 2026 holiday in §4.5: that market is closed all local day, even on a weekday; a neighbouring non-holiday weekday is open during session.
- Frozen instant **2026-11-27 03:55:04 UTC** (10:55:04 in UTC+7, a Friday) — expected open/closed in acceptance B6. If a reference screenshot still shows Wellington orange at this instant, that is a reference-site slip: **follow this table, not the bitmap**.
- Overlap helper: cases in acceptance B7.
- Hand angles at 10:55:04 in UTC+7: hour `360 * (10 + 55/60 + 4/3600) / 24` degrees from 12 o'clock, ±0.1°; minute `360 * (55 + 4/60) / 60`; second `360 * 4 / 60`.
- Changing display timezone does not change any market's open/closed status; arc rotation and hand angles change by `360 * Δminutes / 1440`.
- `HolidayProvider` returns false for a date in an uncovered year (e.g. 2027-01-01) without throwing.
- **Prove a test can fail:** temporarily set London's close to 16:30, confirm the hours test fails, then revert. Leave a short comment in that test file that this was done once.

### 8.2 Visual check

Playwright or headless Chromium: freeze `clock.now()` to 2026-11-27 10:55:04 UTC+7, screenshot the face in light and dark, compare to `clock_light_utc7.png` and `clock_dark_utc7.png` after **masking the centre name** (and any leftover reference domain in the fixture). Pixel-perfect identity is not required. Hand angle error ≤ 1°; open/closed arc colours and ring order must match, except Wellington must be **closed** (gray) per B6 even if a fixture still shows it open. The visual test may skip if the fixture PNGs are not present; unit tests must still run and pass. When the PNGs are present, the visual check is part of the acceptance run. Colours are checked against the Sky tokens (see the addendum).

A 390 px-wide layout check: face not clipped, time pill readable.

---

## 9. Acceptance criteria

Each item needs an automatic check. A criterion without a check is not done. The quality gate uses this list. Deterministic checks first, then visual.

These are PLAN.md §5, adapted to the decisions in §0.

### A. Branding

- **A1.** Repo, page title, visible UI, and source comments contain **none** of: `a reference market-hours clock`, `a reference market-hours clock`, `a reference market-hours clock`, or the reference domain. Check: `rg` over the project (the README may say “inspired by a public market-hours clock” with **no** name; prefer no name at all).
- **A2.** The centre of the dial and the page title show **World Market Clock** only — no other product name, domain, or copyright line.

### B. Session math (inject `now`, no network)

- **B1.** For every market, on a normal Wednesday in June 2026 and a normal Wednesday in December 2026, `isOpen` is true strictly between local open and close, and false at exactly open, exactly close, 1 s before open, and 1 s after close.
- **B2.** All 18 open/close pairs match the table in §4.4 (including London 16:25, Moscow 09:50–18:39, Dubai 14:45, São Paulo 16:55, Chicago 08:30–15:00).
- **B3.** Dubai and Riyadh are closed Friday and Saturday, open Sunday (if not a holiday). Other markets closed Saturday and Sunday, open Monday (if not a holiday).
- **B4.** DST cases, compared to IANA (these are each **market's** UTC offset at the given instant, not the display-timezone picker):
  - New York: closed at 09:29 and open at 09:31 local on a spring Wednesday after the second Sunday in March 2026; the market's UTC offset is −4 in July 2026 and −5 in January 2026.
  - London: market offset +1 in July 2026, +0 in January 2027; last Sunday of March / October transitions.
  - Sydney / Wellington: southern DST (market offset +11 / +13 in January 2026, +10 / +12 in June 2026).
  - São Paulo: market offset stays −3 in both January and July 2026 (no DST).
- **B5.** Each 2026 holiday in §4.5: that market is closed all local day, even on a weekday. A neighbouring non-holiday weekday is open during session.
- **B6.** Frozen instant **2026-11-27 03:55:04 UTC** (10:55:04 UTC+7, a Friday). **Open:** Sydney (14:55 AEDT), Tokyo (12:55 JST), Singapore, Shanghai, Hong Kong (11:55), Mumbai (09:25 IST). **Closed:** Wellington (16:55 NZDT, past 16:45 close), Dubai (07:55, before open), Moscow, Riyadh (Friday is a Riyadh weekend), Johannesburg, Zurich, Frankfurt, London, São Paulo, New York / Toronto / Chicago (still Thursday evening local). If a live reference screenshot still shows Wellington orange at this instant, follow this table, not the bitmap.
- **B7.** Overlap helper: at 01:00 UTC → zone 1; 09:00 UTC → zone 2; 14:00 UTC → zone 3; 19:30 UTC in January (NY standard) → zones 4+5; 19:30 UTC in July (NY DST) → zone 4 only; 03:55 UTC → no zone.
- **B8.** Hour-hand angle at 10:55:04 in UTC+7 is `360 * (10 + 55/60 + 4/3600) / 24` degrees from 12 o'clock, ±0.1°. Minute hand `360 * (55 + 4/60) / 60`, second hand `360 * 4 / 60`, same tolerance.
- **B9.** Changing display timezone does not change any market's true open/closed status; it does change hand angles and arc rotation by `360 * Δminutes / 1440`.
- **B10.** Prove one test can fail: temporarily break London close to 16:30 and confirm B2 fails, then revert.
- **B11.** There is no lunch interval: Tokyo, Hong Kong, Shanghai, and Singapore are open through their mid-session hours on a normal weekday (e.g. Tokyo 12:00 JST on a June Wednesday is open).
- **B12.** `isHoliday` for 2027-01-01 on any market is false and does not throw (2027 not shipped).

### C. Visual / UI

- **C1.** Face is a 24-hour clock, **24 at the top**, clockwise, with minute numerals and two hour and minute hands plus a thin second hand, updating at least once per second.
- **C2.** 18 named arcs on the rings in §5.2, sky blue when open, gray when closed, labels as in §4.2.
- **C3.** Screenshot at frozen 2026-11-27 10:55:04 UTC+7, light theme, compared to `clock_light_utc7.png` (centre name masked): bezel shape, hand positions, which arcs are orange vs gray, and ring order match. Pixel-perfect identity is not required; hand angle error ≤ 1° and open/closed colours must match, except Wellington is gray per B6.
- **C4.** Dark theme: dark bezel/ground, same sky-blue opens, compared to `clock_dark_utc7.png` with the same mask and the same Wellington exception.
- **C5.** Market list open/closed colours `#0B5CAD` / `#475569` at the frozen instant.
- **C6.** Timezone picker includes every offset in §6.1; picking UTC+0 vs UTC+7 rotates arcs and changes the pill text.
- **C7.** Theme, timezone, and mini-clock selection persist across reload.
- **C8.** Mini clocks: selecting e.g. London and Tokyo renders two small 24h clocks with that city's local time and its session arc; deselecting removes them; selection persists.
- **C9.** Viewport 390 px wide: clock is usable, not clipped, time pill readable (layout intent of `clock_mobile_utc7.png`).
- **C10.** No overlap wedge at the frozen 03:55 UTC instant; a wedge is visible if `now` is stubbed to 14:00 UTC (zone 3).
- **C11.** The UI does not show a countdown to next open or close (assert: no element whose text matches a remaining-time pattern such as `in 0h`, `closes in`, or `opens in`).

### D. Engineering / ops

- **D1.** `npm test` is all deterministic checks and is green. (Visual comparison may skip when reference PNGs are absent; if so, the report must say the visual check was skipped.)
- **D2.** `npm run build` produces a static directory (Vite default `dist/`) that can be opened locally with `vite preview` (or equivalent). No required network calls at runtime.
- **D3.** README: how to install, test, run, change holidays, and publish to GitHub Pages; states the build machine path `the project directory`; states that nothing is paid; states **holiday coverage is 2026 only**.
- **D4.** No secrets, no tracking, no ads.
- **D5.** Work happens on the build machine at `the project directory` only; do not install anything that costs money.
- **D6.** Vite `base` is configurable (e.g. `BASE_PATH=/world-market-clock/` for a project site, or `/` for a user site). A production build with a non-root base still loads JS, CSS, and assets (no absolute `/assets/...` that break under a subpath). A GitHub Actions workflow in the repo builds and deploys that static output to **GitHub Pages** at no cost. No custom domain in v1.

---

## 10. Tech stack and repo layout

- **Vite + TypeScript**, static SPA, no backend.
- **SVG** for the main face and mini clocks (not canvas, not copied bitmaps).
- Vanilla TypeScript is enough. A light view library is optional only if it stays a dev/runtime dependency that is free and does not complicate the static build.
- **Vitest** for §8.1. Playwright or headless Chromium for §8.2 when fixtures exist.
- Free fonts only (system or SIL/OFL). Self-host any webfont used.
- One heavy job at a time on an 8 GB machine; stop if free memory or disk is low.
- Follow the existing the project owner dev standard: a machine check for every rule; test first; prove a check can fail (B10); small commits; plain error messages.

Suggested tree at `the project directory`:

```
package.json
vite.config.ts          # base: process.env.BASE_PATH || '/'
tsconfig.json
index.html
README.md
.github/workflows/pages.yml
src/
  main.ts
  styles.css
  clockPort.ts          # ClockPort, systemNow
  session/
    types.ts
    markets.ts          # the 18 records
    holidays.json       # year-keyed file
    holidayProvider.ts  # interface + StaticHolidayProvider
    status.ts           # isOpen, local time, weekends
    angles.ts           # hands, arc starts, zone rotation
    overlaps.ts         # UTC window helper
  render/
    ClockFace.ts        # main SVG
    geometry.ts
    MiniClock.ts
  ui/
    Settings.ts
    MarketList.ts
    HowItWorks.ts
    persistence.ts
    theme.ts
  app.ts
tests/
  status.test.ts
  dst.test.ts
  holidays.test.ts
  geometry.test.ts
  overlaps.test.ts
  persistence.test.ts
  visual.spec.ts        # optional when fixtures exist
```

No reference bitmaps, names, or logos in this tree.

`vite.config.ts` must honour `BASE_PATH` (or `VITE_BASE`) so GitHub Pages project sites work. Client asset URLs must use `import.meta.env.BASE_URL`.

---

## 11. Deploy to GitHub Pages

v1 is published, for free, as a GitHub Pages site.

1. The product lives in a public GitHub repository. The recommended repository name is `world-market-clock` (no reference name). the project owner (or the builder, with the project GitHub access already in place) creates that repo when it is time to publish — creating it is not required to develop locally on the build machine.
2. `npm run build` emits only static files. The workflow sets `BASE_PATH` to `/world-market-clock/` for a project site (`https://<user>.github.io/world-market-clock/`), or `/` if the repo is published as a user/organization site.
3. A GitHub Actions workflow on `main` (or `gh-pages` deploy, using the official `actions/upload-pages-artifact` and `actions/deploy-pages` actions) builds with Node LTS and deploys the output. This is free. No paid Actions minutes plan, no custom domain, no paid DNS.
4. Until the repo is published, `npm run build && npm run preview` on the build machine is the local stand-in.
5. Do not add a paid domain, a paid font CDN, or analytics. If a future custom domain is wanted, ask the project owner with an exact price first (PLAN.md §8).

---

## 12. Constraints (always on)

- Own branding only; no reference name or logo.
- Build on the build machine at `the project directory` only.
- No orders, no broker, no paid data.
- Do not enter credentials or complete any login for the project owner, except using an already-available GitHub login if the project owner has asked to publish.
- If something is unclear, stop and ask the project owner.
- Ask the project owner before any cost.

---

## 13. Spec self-review

Checked after drafting; issues were fixed in place.

- **Placeholders:** none. 2027 holidays are not a blank — they are explicitly not shipped, with the hook and README text defined.
- **Consistency:** scope, architecture, data, visuals, tests, and acceptance criteria all describe the same 18 markets, the same exclusive open rule, no lunch, no countdown, IANA DST, device clock, SVG face, fixed-offset display zone, 2026-only holidays, and GitHub Pages with a configurable base.
- **Scope:** one static front-end; suitable for a single implementation plan.
- **Ambiguity resolved in this draft:** dark theme applies to the clock faces only (page chrome stays light, matching the reference screenshots); label flip uses a geometric lower-half rule; arcs and wedges are drawn in place from the display-zone angle formula (no second layer rotation); city dots sit at local-midnight angles on a 85 px radius and are not pixel-acceptance items; Wellington at the frozen instant is closed even if a screenshot disagrees; Moscow close stays 18:39; Toronto label is `TSX - TORONTO`; B4 “offset” means the market's IANA offset, not the picker; no rollover line; no 12-hour mode; no hamburger; visual tests may skip in CI without fixtures but unit tests may not.

---

## 14. Addendum (2026-11-27) — City (IANA) display timezones

Per the project follow-up decision on 2026-11-27:

- **City or fixed-offset display timezone:** The display timezone picker (both the one-step selector beside the time pill and the selector inside the settings panel) now offers a `Cities` group (IANA zones) above the `UTC offsets` group (`UTC−12…UTC+14`, including `:30` and `:45`).
- **Storage and precedence:** Picking a city stores its IANA zone identifier under `wmc.timeZone` and removes `wmc.utcOffset`; picking a fixed offset stores `wmc.utcOffset` and removes `wmc.timeZone`. Only one mode is active at a time (`wmc.timeZone` takes precedence when valid). First visit with empty storage continues to persist the initial default offset to `wmc.utcOffset`.
- **Automatic DST on every tick:** When `wmc.timeZone` is active, the display UTC offset is evaluated at each clock tick from that IANA zone for the current instant via `Intl.DateTimeFormat`, so daylight-saving transitions update the dial, hands, session arcs, upright labels, overlap wedges, meridian dots, and digital pill (`<City> UTC±H:MM HH:MM:SS`) automatically.

---

## 15. Addendum (2026-11-27) — display cities and Sky palette

These updates were made after the first design approval and are part of version 1.

1. **Display time zone.** The picker offers IANA cities (Bangkok, Tokyo, Hong Kong, Shanghai, Singapore, Sydney, Wellington, Mumbai, Dubai, Moscow, Johannesburg, Frankfurt, London, New York, Chicago, Los Angeles, UTC, Riyadh, Zurich, São Paulo, Toronto) above the fixed UTC offset list. Choosing a city stores the IANA zone and computes the offset at each tick, so daylight saving follows the city. Choosing an offset still uses a fixed offset. First visit writes the default offset so the dial does not jump later if the browser’s own daylight-saving offset changes.

2. **Sky palette.** Light and dark use the Sky tokens (open `#7CC4F2` / `#93D2FA`, closed `#E3E6EA` / `#475060`, overlap `#FDE68A` / `#FCD34D`, bezel `#1F3A5F` / `#0F1E33`, page `#FFFFFF` / `#0B1220`). Dark theme restyles the whole page, not only the dial. Text, numerals, hands, and ticks meet WCAG AA contrast (at least 4.5:1 for text, 3:1 for hands and ticks), covered by a unit test.

3. **Settings.** Light and Dark controls are in the gear panel. Mini-clock controls are updated in place so clicks and focus survive the one-second tick.

Where an earlier section of this document conflicts with this addendum, this addendum wins.

### Sky palette token reference

Per the project decision on 2026-11-27 selecting palette B (**Sky**), the four original orange, mid-gray, pale-mint, and dark-slate palette colours are removed from the codebase entirely and replaced by the Sky theme tokens below (`src/render/theme.ts`):

| `ThemeTokens` key | Role | Light | Dark |
|---|---|---|---|
| `pageBg` | Page background (`body` / `.wmc-shell`) | `#FFFFFF` | `#0B1220` |
| `clockGround` | Dial face ground inside bezel | `#FFFFFF` | `#0B1220` |
| `bezel` | 24-hour outer bezel ring (and dark UI panel surface) | `#1F3A5F` | `#0F1E33` |
| `bezelNumeral` | 24-hour bezel numerals (`24`, `01`…`23`) | `#F8FAFC` | `#E2E8F0` |
| `grayDisc` | Subtle inner disc behind session rings (`r = 236`) | `#F4F7FA` | `#111C2E` |
| `minuteNumeral` | Minute ring numerals outside active overlap wedges | `#475569` | `#94A3B8` |
| `wedgeNumeral` | Minute ring numerals inside active overlap wedges | `#1E293B` | `#0B1220` |
| `centreText` | Centre text mark (`World Market Clock`) | `#1E293B` | `#E2E8F0` |
| `tick` | Radial hour lines and minute ticks outside overlap wedges | `#64748B` | `#64748B` |
| `wedgeTick` | Radial hour segments (`r >= 54`) and minute ticks inside overlap wedges | `#1E293B` | `#0B1220` |
| `hourMinuteHand` | Hour and minute hand fill | `#1F3A5F` | `#F8FAFC` |
| `secondHand` | Second hand fill/stroke | `#0C4A6E` | `#38BDF8` |
| `handOutline` | Thin outline stroke on hands for cross-surface contrast | `""` (none needed) | `#0B1220` |
| `openArc` | Open market session arc fill | `#7CC4F2` | `#93D2FA` |
| `closedArc` | Closed market session arc fill | `#E3E6EA` | `#475060` |
| `openArcLabel` | Curved exchange/city label on open arcs | `#0F172A` | `#0B1220` |
| `closedArcLabel` | Curved exchange/city label on closed arcs | `#1E293B` | `#F8FAFC` |
| `overlap` | High-activity UTC overlap wedge fill | `#FDE68A` | `#FCD34D` |
| `cityDot` | Meridian dot fill (`r = 85`) | `#18C8A0` | `#18C8A0` |
| `pillBg` | Digital time pill background (`#162944` lifted from `#0B1220` in dark mode) | `#1F3A5F` | `#162944` |
| `pillText` | Digital time pill text | `#FFFFFF` | `#F8FAFC` |
| `chromeText` | Page chrome text and mini-clock `HH:MM:SS` + city caption | `#1E293B` | `#E2E8F0` |
| `listOpenText` | Market list open row text | `#0B5CAD` | `#93D2FA` |
| `listClosedText` | Market list closed row text | `#475569` | `#94A3B8` |

*(Center hub cap uses `#64748B` fill with `#334155` light / `#94A3B8` dark stroke.)*

### Clauses superseded by §15

This addendum explicitly supersedes:
- **§3.7 and §13 ("clock faces only" / light page in dark mode):** Dark mode no longer keeps page chrome light `#F8F8F8`. Instead, switching to dark mode sets the page background (`body` / `.wmc-shell`) to `#0B1220` with `#E2E8F0` chrome text, styles settings/market-list/how-it-works panels and `<select>` controls on `#0F1E33` surfaces with `#475060` / `#1F3A5F` borders and `#E2E8F0` text, and renders the time pill on `#162944` with `#F8FAFC` text.
- **§5.2 arc fills:** Open and closed session arcs use Sky `#7CC4F2` / `#E3E6EA` (light) and `#93D2FA` / `#475060` (dark) with per-state WCAG AA label fills (`openArcLabel` / `closedArcLabel`).
- **§5.7 colour table:** Superseded in full by the §15 `ThemeTokens` table above.
- **§5.9 mini-clock caption `#2A343F`:** Mini-clock captions (`HH:MM:SS` and city name) use `chromeText` (`#1E293B` in light mode, `#E2E8F0` in dark mode) so they remain ≥ 4.5:1 against `pageBg` in both themes.
- **§9 C1 hand colours, C2/C3/C4 "orange" open arcs, and C5 market-list colours:** Hands use `#1F3A5F` / `#0C4A6E` in light mode and `#F8FAFC` / `#38BDF8` with `#0B1220` outline strokes in dark mode; open/closed arcs use the Sky tokens above (visual comparison checks geometry, all 18 open/closed states, and hand angles against the fixtures while verifying rendered colours against the Sky tokens); market-list rows use `listOpenText` / `listClosedText` (`#0B5CAD` / `#475569` light, `#93D2FA` / `#94A3B8` dark).
