# Changelog

## 1.0.0 — 2026-11-27

First public release of World Market Clock.

### Features

- 24-hour SVG dial with 18 cash-equity sessions, 24 at the top, and a digital time pill.
- Open and closed session arcs and a market list (weekends, 2026 holidays, and IANA daylight saving).
- Yellow UTC overlap wedges for high-activity hours.
- Display time zone picker: IANA cities (daylight saving follows the city) and fixed UTC offsets from UTC−12 to UTC+14.
- Optional per-market mini clocks in that market’s local time.
- Sky light and dark palette, with a unit test that checks WCAG AA contrast.
- Settings (theme, time zone, mini clocks) remembered in the browser.
- Static Vite + TypeScript build, ready for GitHub Pages at `/world-market-clock/`.

### Fixes

- Mini-clock controls stay clickable and keep keyboard focus across the one-second tick, instead of being rebuilt every second.
- Light and Dark controls live in the gear (settings) panel.
- The visual test now checks geometry, open/closed state, hand angles, and Sky colours at a frozen time, and skips cleanly when fixture screenshots are missing.
- The first visit saves the default display offset, so the dial does not jump later if the browser’s own daylight-saving offset changes.
- The time zone picker correctly applies a city or a UTC offset and keeps the choice on reload.
- City entries use IANA time zones so daylight saving is computed from the zone, not a fixed offset.
- The Sky palette is the product look, with a contrast test for text, numerals, hands, and ticks.
