# World Market Clock — Product plan

A static website whose 24-hour market watch shows 18 cash-equity sessions on one dial, with arcs that turn sky blue when a market is open and gray when it is closed, a 24-hour hour hand plus minute and second hands, display time-zone rotation, daylight saving, holidays, light and dark Sky themes, a market list, and optional per-market mini clocks.

This is not a clone of a full marketing or news site. Version 1 is the clock, the list, mini clocks, settings, and persistence only.

**Branding:** World Market Clock is our own name and mark. Do not use the name, logo, domain, or artwork of a reference market-hours clock. Recreate the watch as original SVG; do not copy that clock’s bitmap or vector artwork into the repository.

Live site: https://aon9669.github.io/world-market-clock/

---

## 1. Goal

Ship a static site that looks and behaves like a classic 24-hour market-hours clock, under our own name: one face for 18 world cash-equity sessions, coloured arcs for open and closed, timezone-aware hands and labels, holidays, Sky light and dark, a market list, and optional mini clocks. It uses the device clock only. There is no backend and no paid data.

---

## 2. What the clock does

### 2.1 Face geometry (SVG viewBox 607×607, centre 303,303)

- **24-hour bezel:** numerals **24 at the top**, then **01 … 23** clockwise. Sky light: bezel `#1F3A5F`, page and face `#FFFFFF`. Sky dark: bezel `#0F1E33`, page and face `#0B1220`.
- **Minute ring** just inside the bezel: 60, 05, 10 … 55.
- **Radial ticks:** 24 hour lines from a small hub to the bezel.
- **Hands** pivot at (303,303) and redraw about once per second:
  - Hour: one revolution per **24 hours**. Angle = `360 * (localHoursFractional / 24)`.
  - Minute: `360 * (minutesFractional / 60)`.
  - Second: `360 * (seconds / 60)`.
  - Small circular cap at the hub.
- **Digital readout** under the face: selected offset or city plus `HH:MM:SS` in that zone (for example `Bangkok UTC+7:00 10:55:04` or `UTC+7:00 10:55:04`).
- **Centre label:** the text **World Market Clock** only.

### 2.2 Session arcs (18 markets, concentric rings)

Each market is a roughly 15 px-thick arc whose length is open duration / 24h × 360°, started at local open in the **selected display time zone**.

Open colour: **`#7CC4F2`** (light) / **`#93D2FA`** (dark). Closed: **`#E3E6EA`** (light) / **`#475060`** (dark). Curved, all-caps label on the arc, form `EXCHANGE - CITY` (examples: `LSE - LONDON`, `NYSE, NASDAQ - NEW YORK`, `BM&FBOVESPA - SÃO PAULO`, `JPX - TOKYO`).

When the selected time zone would render a label upside down, flip the label so it stays upright (midpoint in the lower half of the dial, 90° inclusive to 270° exclusive from 12 o’clock).

**Rings, outer → inner** (radius in 607 px-face pixels):

| r inner–outer | Markets sharing the ring |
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

Teal dots (`#18C8A0`) mark selected cities’ meridians for at least: Wellington, Sydney, Singapore, Hong Kong, Shanghai, Tokyo, Riyadh, London, New York. A disc behind the rings uses `#F4F7FA` in light and `#111C2E` in dark.

Display time can be a **fixed UTC offset** or an **IANA city**. For a city, the offset is computed at each tick from that zone, so daylight saving follows the city. Hands, arcs, labels, the time pill, overlap wedges, and dots all use that display zone.

### 2.3 Overlap highlights

Yellow wedges, `#FDE68A` (light) / `#FCD34D` (dark), are drawn under the arcs when the current **UTC** time falls in these windows (exclusive bounds). Zone 4/5 depends on whether **New York daylight saving** is active:

| Zone | UTC window | When |
|---|---|---|
| 1 | 00:00–02:00 | always |
| 2 | 07:00–11:00 | always |
| 3 | 12:30–17:00 | always |
| 4 | 19:00–20:00 | New York daylight saving on |
| 4 + 5 | 19:00–21:00 | New York daylight saving off |

### 2.4 Markets, hours, weekends, daylight saving

Times are **local exchange time**. Status is open only if all of: not a weekend, not a holiday, and `open < localTimeOfDay < close` (exclusive at both ends). There are **no lunch breaks**; each regular session is one continuous block.

| # | City | Venue | Standard UTC | Open | Close | Weekend | Daylight saving (IANA) |
|---|---|---|---:|---|---|---|---|
| 1 | Wellington | NZX | +12 | 10:00 | 16:45 | Sat–Sun | `Pacific/Auckland` |
| 2 | Sydney | ASX | +10 | 10:00 | 16:00 | Sat–Sun | `Australia/Sydney` |
| 3 | Tokyo | JPX | +9 | 09:00 | 15:00 | Sat–Sun | none (`Asia/Tokyo`) |
| 4 | Singapore | SGX | +8 | 09:00 | 17:00 | Sat–Sun | none (`Asia/Singapore`) |
| 5 | Shanghai | SSE | +8 | 09:30 | 15:00 | Sat–Sun | none (`Asia/Shanghai`) |
| 16 | Hong Kong | HKEx | +8 | 09:30 | 16:00 | Sat–Sun | none (`Asia/Hong_Kong`) |
| 17 | Mumbai | NSE | +5:30 | 09:15 | 15:30 | Sat–Sun | none (`Asia/Kolkata`) |
| 6 | Dubai | DFM | +4 | 10:00 | 14:45 | **Fri–Sat** | none (`Asia/Dubai`) |
| 7 | Moscow | MOEX | +3 | 09:50 | 18:39 | Sat–Sun | none (`Europe/Moscow`) |
| 8 | Riyadh | Tadawul | +3 | 10:00 | 15:20 | **Fri–Sat** | none (`Asia/Riyadh`) |
| 9 | Johannesburg | JSE | +2 | 09:00 | 17:00 | Sat–Sun | none (`Africa/Johannesburg`) |
| 10 | Zurich | SIX | +1 | 09:00 | 17:30 | Sat–Sun | `Europe/Zurich` |
| 11 | Frankfurt | FWB | +1 | 09:00 | 17:30 | Sat–Sun | `Europe/Berlin` |
| 12 | London | LSE | +0 | 08:00 | 16:25 | Sat–Sun | `Europe/London` |
| 18 | São Paulo | B3 / BOVESPA | −3 | 10:00 | 16:55 | Sat–Sun | none (`America/Sao_Paulo`, off since 2020) |
| 13 | New York | NYSE, NASDAQ | −5 | 09:30 | 16:00 | Sat–Sun | `America/New_York` |
| 14 | Toronto | TSX | −5 | 09:30 | 16:00 | Sat–Sun | `America/Toronto` |
| 15 | Chicago | NYSE Chicago | −6 | 08:30 | 15:00 | Sat–Sun | `America/Chicago` |

Daylight-saving transitions follow those IANA zones. Tests still check expected 2026 offsets. Moscow close 18:39 is intentional (09:50 plus 31740 seconds). Toronto’s label is `TSX - TORONTO`. Hong Kong’s label is `HKEX - HONG KONG`. NYSE and NASDAQ share one arc; Euronext is not a separate arc.

### 2.5 Holidays (2026 list)

Dates are checked against the market’s **local** calendar date and are stored year-keyed as ISO dates in `src/session/holidays.json`. Version 1 ships **2026 only**. If a year is missing from the file, that year has no holiday closures (weekends and session hours still apply).

- Wellington: 01.01, 02.01, 06.02, 03.04, 06.04, 01.06, 10.07, 26.10, 25.12, 28.12
- Sydney: 01.01, 26.01, 03.04, 06.04, 08.06, 03.08, 05.10, 25.12, 28.12
- Tokyo: 01.01, 02.01, 12.01, 11.02, 23.02, 20.03, 29.04, 04.05, 05.05, 06.05, 20.07, 11.08, 21.09, 22.09, 23.09, 12.10, 03.11, 23.11, 31.12
- Singapore: 01.01, 16.02, 17.02, 20.03, 03.04, 01.05, 27.05, 01.06, 10.08, 09.11, 25.12
- Shanghai: 01.01, 16.02, 17.02, 18.02, 19.02, 20.02, 06.04, 01.05, 04.05, 05.05, 19.06, 25.09, 01.10, 02.10, 05.10, 06.10, 07.10
- Dubai: 01.01, 20.03, 23.03, 26.05, 27.05, 28.05, 29.05, 16.06, 17.06, 25.08, 01.12, 02.12, 03.12
- Moscow: 01.01, 02.01, 05.01, 06.01, 07.01, 08.01, 09.01, 23.02, 09.03, 01.05, 11.05, 12.06, 04.11, 31.12
- Riyadh: 22.02, 18.03, 19.03, 22.03, 23.03, 26.05, 27.05, 28.05, 31.05, 23.09
- Johannesburg: 01.01, 03.04, 06.04, 27.04, 01.05, 16.06, 10.08, 24.09, 16.12, 25.12
- Zurich: 01.01, 02.01, 03.04, 06.04, 14.05, 25.05, 24.12, 25.12, 31.12
- Frankfurt: 01.01, 03.04, 06.04, 01.05, 24.12, 25.12, 26.12, 31.12
- London: 01.01, 03.04, 06.04, 04.05, 25.05, 31.08, 25.12, 28.12
- New York: 01.01, 19.01, 16.02, 03.04, 25.05, 19.06, 03.07, 07.09, 26.11, 25.12
- Toronto: 01.01, 16.02, 03.04, 18.05, 01.07, 03.08, 01.09, 07.09, 12.10, 25.12, 28.12
- Chicago: 01.01, 19.01, 16.02, 03.04, 25.05, 19.06, 03.07, 07.09, 26.11, 25.12
- Hong Kong: 01.01, 17.02, 18.02, 19.02, 03.04, 06.04, 01.05, 22.05, 19.06, 01.07, 01.10, 07.10, 19.10, 25.12
- Mumbai: 26.02, 04.03, 20.03, 27.03, 31.03, 03.04, 14.04, 01.05, 27.05, 28.08, 14.09, 02.10, 20.10, 09.11, 24.11, 25.12
- São Paulo: 01.01, 16.02, 17.02, 18.02, 03.04, 21.04, 01.05, 04.06, 09.07, 07.09, 12.10, 02.11, 20.11, 25.12, 31.12

### 2.6 Open/closed UI (no countdown)

- Arc and its label switch sky blue / gray as status changes.
- The “show markets” list colours each name **`#0B5CAD`** when open and **`#475569`** when closed in light theme (`#93D2FA` / `#94A3B8` in dark).
- There is **no countdown** to the next open or close.

### 2.7 Time zone, theme, mini clocks, persistence

- Settings gear: display time zone (Cities group above UTC offsets), Light / Dark, and “show market clocks”.
- A quick zone selector also sits near the time pill.
- Default on first visit: the browser’s current offset is saved so the face does not jump later if the browser’s own daylight-saving offset changes. Choosing a city stores the IANA zone and computes the offset at each tick.
- Light/Dark restyles the page and the clock using the Sky tokens. Open sky blue stays in the Sky open tokens above. Text, numerals, hands, and ticks are chosen to meet WCAG AA contrast (at least 4.5:1 for text, 3:1 for hands and ticks).
- Mini clocks: a picker for the same 18 cities. Each selected city gets a small 24-hour clock showing that market’s local time, its one session arc, digital `HH:MM:SS`, and the city name. Preferences persist in `localStorage` (keys under `wmc.`). Mini-clock controls are updated in place so clicks and focus survive the one-second tick.
- Time source: the device clock, through an injectable clock port. No paid time API.

### 2.8 Layout

- Title and gear above a large clock; “show markets”, the time pill, a zone selector, and “how it works” under it; optional market list and mini clocks.
- Responsive face widths: default about 570 px, then 65% / 80% / 90% / 100% of the column at 1069 / 760 / 675 / 538 px and below. At 390 px the face stays usable and unclipped.

### 2.9 Out of scope for version 1

News, live quote widgets, economic calendars, charts, donate or shop links, alerts, a 12-hour format option, a separate settlement line, per-market schedule pages, and a sidebar of extra tools.

---

## 3. Tech stack

- Vite + TypeScript, static site, no backend.
- SVG for the face. Vanilla TypeScript.
- Vitest for session math (open/close, daylight saving, holidays, angles) with an injectable `now()`.
- Playwright for an optional frozen-time visual check. The test skips if fixture screenshots are absent. Colours are checked against Sky tokens, not against old screenshots as a colour source.
- Free fonts only (system or SIL/OFL).
- npm only. No paid services.

---

## 4. Suggested layout

```
package.json
vite.config.ts
tsconfig.json
index.html
README.md
CHANGELOG.md
.github/workflows/pages.yml
src/
  main.ts
  styles.css
  clockPort.ts
  session/          # markets, holidays, status, angles, overlaps, offsets
  render/           # SVG face, mini clocks, Sky theme tokens
  ui/               # settings, market list, persistence, how-it-works
tests/
docs/
  PLAN.md
  superpowers/specs/
  superpowers/plans/
```

No artwork from a reference market-hours clock belongs in this tree.

---

## 5. Acceptance criteria

Deterministic checks first, then visual. Each item needs an automatic check.

### A. Branding

- **A1.** The repository, page title, visible UI, and source comments must not contain the name, stylizations, or domain of a reference market-hours clock.
- **A2.** The centre of the dial and the page title show **World Market Clock** only.

### B. Session math (inject `now`, no network)

- **B1.** For every market, on a normal Wednesday in June 2026 and a normal Wednesday in December 2026, open is true strictly between local open and close, and false at exactly open, exactly close, 1 s before open, and 1 s after close.
- **B2.** All 18 open/close pairs match the table in §2.4 (including London 16:25, Moscow 09:50–18:39, Dubai 14:45, São Paulo 16:55, Chicago 08:30–15:00).
- **B3.** Dubai and Riyadh are closed Friday and Saturday, open Sunday (if not a holiday). Other markets closed Saturday and Sunday, open Monday (if not a holiday).
- **B4.** Daylight-saving cases, compared to IANA (each market’s offset, not the display picker): New York −5 in January 2026 and −4 in July 2026, and closed at 09:29 / open at 09:31 local on the Wednesday after the second Sunday in March 2026; London +1 in July 2026 and +0 in January 2027; Sydney / Wellington +11 / +13 in January 2026 and +10 / +12 in June 2026; São Paulo stays −3 in both January and July 2026.
- **B5.** Each 2026 holiday in §2.5: that market is closed all local day, even on a weekday. A neighbouring non-holiday weekday is open during session.
- **B6.** Frozen instant **2026-11-27 03:55:04 UTC** (10:55:04 UTC+7, a Friday). Open: Sydney, Tokyo, Singapore, Shanghai, Hong Kong, Mumbai. Closed: Wellington (16:55 after 16:45 close), Dubai, Moscow, Riyadh (Friday weekend), Johannesburg, Zurich, Frankfurt, London, São Paulo, New York, Toronto, Chicago. If a reference screenshot still shows Wellington as open at this instant, follow this table, not the bitmap.
- **B7.** Overlap helper: 01:00 UTC → zone 1; 09:00 UTC → zone 2; 14:00 UTC → zone 3; 19:30 UTC in January → zones 4+5; 19:30 UTC in July → zone 4 only; 03:55 UTC → no zone.
- **B8.** Hour-hand angle at 10:55:04 in UTC+7 is `360 * (10 + 55/60 + 4/3600) / 24` degrees from 12 o’clock, ±0.1°. Minute and second hands use the matching formulas, same tolerance.
- **B9.** Changing display time zone does not change any market’s true open/closed status; it does change hand angles and arc rotation by `360 * Δminutes / 1440`.
- **B10.** Prove one test can fail: temporarily break London close to 16:30 and confirm B2 fails, then revert.
- **B11.** No lunch interval: Tokyo, Hong Kong, Shanghai, and Singapore are open through mid-session on a normal weekday.
- **B12.** A date in 2027 is not a holiday (2027 is not shipped) and does not throw.

### C. Visual / UI

- **C1.** Face is a 24-hour clock, 24 at the top, with minute numerals and hour, minute, and second hands, updating at least once per second.
- **C2.** 18 named arcs on the rings in §2.2, sky blue when open, gray when closed, labels as specified.
- **C3–C4.** Frozen-time screenshots in light and dark at 2026-11-27 10:55:04 UTC+7: bezel shape, hand positions (≤ 1°), open/closed state, and ring order match the intended layout. Colours must match the Sky tokens. Wellington is closed. Pixel-perfect identity with any third-party screenshot is not required. The test may skip if fixtures are absent.
- **C5.** Market list uses the Sky open/closed text colours at the frozen instant.
- **C6.** The time zone picker includes the cities listed in `src/session/offsets.ts` (see spec §§14–15) and UTC offsets UTC−12…UTC+14 (including `:30` and `:45`); picking UTC+0 vs a UTC+7 city or offset rotates arcs and changes the pill text.
- **C7.** Theme, time zone, and mini-clock selection persist across reload. The first visit writes the default offset.
- **C8.** Mini clocks for selected cities show local time and the session arc; deselecting removes them; controls remain usable across ticks; selection persists.
- **C9.** At 390 px wide the clock is usable, not clipped, and the time pill is readable.
- **C10.** No overlap wedge at the frozen 03:55 UTC instant; a wedge is visible if `now` is stubbed to 14:00 UTC (zone 3).
- **C11.** The UI does not show a countdown to the next open or close.
- **C12.** Sky contrast unit tests meet WCAG AA (4.5:1 text, 3:1 hands and ticks) in both themes.

### D. Engineering

- **D1.** `npm test` is green. Visual comparison may skip when fixtures are absent; the report must say so.
- **D2.** `npm run build` produces a static `dist/` that can be previewed locally. No required network calls at runtime.
- **D3.** README: how to install, test, run, change holidays, and deploy to GitHub Pages; states that nothing is paid; states holiday coverage is 2026 only.
- **D4.** No secrets, no tracking, no ads.
- **D5.** Vite `base` is configurable (`BASE_PATH=/world-market-clock/` for the project site). The GitHub Actions workflow builds and deploys that output to GitHub Pages at no cost. No custom domain in version 1.

---

## 6. Constraints

- Own branding only; no name or logo from a reference market-hours clock.
- No orders, no broker, no paid data.
- Ask before any cost.
