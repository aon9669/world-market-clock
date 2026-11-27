# World Market Clock Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **This build is assigned to the builder**, in a local project directory, working on git branch `feat/v1`. The quality gate reviews every **pass** (not every tiny step) with the command checklist at the end of that pass, then does a pstack review. Do not start Pass 1 until Pass 0's gate is green. Do not create the GitHub repository `world-market-clock` under `aon9669`, or publish Pages, until the project owner explicitly says to publish.

**Goal:** Build a static World Market Clock site — a 24-hour SVG dial for 18 cash-equity sessions, with open/closed arcs and list, mini clocks, timezone and light/dark settings, persistence, 2026 holidays, and a GitHub Pages-ready build — under our own name only.

**Architecture:** Pure session-math modules (injectable `ClockPort.now()`, IANA DST, `HolidayProvider`) compute status and angles. An SVG renderer draws the face from those results and never decides open/closed. Settings persist through a storage adapter. No backend and no required network calls at runtime.

**Tech Stack:** Vite + TypeScript (vanilla, no UI framework), Vitest, happy-dom for SVG/DOM unit tests, Playwright only for the optional frozen-time visual check, IBM Plex Sans or Inter (SIL/OFL, self-hosted or system), npm only.

## Global Constraints

- Product name is **World Market Clock** only. Repo, page title, UI, comments, and commit messages must not contain `a reference market-hours clock`, `a reference market-hours clock`, `a reference market-hours clock`, or the reference site's domain.
- Do not copy reference PNG/SVG/font artwork into the product tree. Recreate the face as original SVG.
- Work in a local project directory. One heavy job at a time (do not run `npm test`, `npm run build`, and Playwright together). Stop if free memory or disk is low.
- npm only. No pnpm, yarn, paid services, paid fonts, paid time APIs, tracking, ads, or secrets.
- Device clock only, through `ClockPort`. Session math never calls `Date.now()` or `new Date()` without an argument.
- Vite `base` is `process.env.BASE_PATH || "/"`. Client URLs use `import.meta.env.BASE_URL`.
- Holiday coverage in v1 is **2026 only**. No lunch breaks. No countdown. Always 24-hour time.
- GitHub repo `world-market-clock` under GitHub account `aon9669` is created **only at publish time**, and only after an explicit go-ahead. Until then, local `npm run build && npm run preview` is enough.
- Follow TDD: failing test, verify fail, minimal implementation, verify pass, commit. Small commits on `feat/v1`.
- Spec (source of truth): `the research notes` (also copy or open it on the build machine when building). Every task's requirements include this section.

---

## File map

All paths are relative to `the project directory`.

| Path | Responsibility |
|---|---|
| `package.json` | npm scripts: `test`, `build`, `preview`, `check:branding` |
| `vite.config.ts` | `base: process.env.BASE_PATH \|\| "/"`, Vitest config (`environment: "happy-dom"`) |
| `tsconfig.json` | Strict TypeScript |
| `index.html` | Page title World Market Clock; mount node `#app` |
| `README.md` | Install, test, run, holidays, Pages; no paid services; 2026-only holidays |
| `.gitignore` | `node_modules/`, `dist/`, `fixtures/ref/`, OS junk |
| `.github/workflows/pages.yml` | Free GitHub Pages build + deploy (used only after the project publish go) |
| `scripts/check-branding.mjs` | Fail if forbidden reference names appear in tracked source |
| `src/main.ts` | Boot: load settings, start tick, mount UI |
| `src/app.ts` | Compose face, list, settings, mini clocks, how-it-works |
| `src/styles.css` | Page chrome, responsive face widths (spec §5.8) |
| `src/clockPort.ts` | `ClockPort`, `systemNow`, `fixedClock` |
| `src/session/types.ts` | `MarketId`, `Market`, `LocalYmd`, `HolidayProvider`, `ThemeName`, `Settings` |
| `src/session/markets.ts` | The 18 `MARKETS` records (spec §4.2, §4.4, §5.2) |
| `src/session/holidays.json` | Year-keyed 2026 dates (spec §4.5, verbatim) |
| `src/session/holidayProvider.ts` | `StaticHolidayProvider` |
| `src/session/status.ts` | Local time via IANA, `isOpen`, weekends |
| `src/session/angles.ts` | Hands, arc start/sweep, display-zone mapping |
| `src/session/overlaps.ts` | UTC overlap windows + NY DST |
| `src/session/offsets.ts` | Display-offset token list, parse/format, time-pill string |
| `src/render/geometry.ts` | 607 viewBox, centre 303, ring radii, label-flip helper |
| `src/render/theme.ts` | Light/dark tokens (spec §5.7) |
| `src/render/ClockFace.ts` | Main SVG face |
| `src/render/MiniClock.ts` | Small per-market SVG clock |
| `src/ui/persistence.ts` | `StorageAdapter`, localStorage + memory fallback |
| `src/ui/Settings.ts` | Gear panel: timezone, theme, mini-clock checkboxes |
| `src/ui/MarketList.ts` | Show-markets list, open/closed colours |
| `src/ui/HowItWorks.ts` | Short panel in our own words |
| `tests/helpers.ts` | `utcMs`, frozen instants, `StaticHolidayProvider` fixture |
| `tests/markets.test.ts` | B2 |
| `tests/holidays.test.ts` | B5, B12 |
| `tests/status.test.ts` | B1, B3, B11 |
| `tests/dst.test.ts` | B4 |
| `tests/frozen.test.ts` | B6 |
| `tests/overlaps.test.ts` | B7 |
| `tests/geometry.test.ts` | B8, B9, label flip |
| `tests/persistence.test.ts` | C6 tokens, C7 load/save, storage errors |
| `tests/ui.test.ts` | C5, C8, C10, C11, A2 |
| `tests/branding.test.ts` | A1 (calls the same rules as the script) |
| `tests/visual.spec.ts` | C3, C4, C9 — skips if fixtures missing |
| `fixtures/ref/` | Gitignored local copies of reference screenshots |

No reference bitmaps, names, or logos in this tree (except the gitignored fixtures, which are not committed).

---

## Reference assets for the build machine

The builder needs these **study screenshots** for visual checks (C3, C4, C9). They must **not** be committed to `the project directory`.

**Required for the visual gate (when present):**

| File on the research box | Purpose |
|---|---|
| `the research notes` | C3 light face at 2026-11-27 10:55:04 UTC+7 |
| `the research notes` | C4 dark face, same instant |
| `the research notes` | C9 390 px layout intent |

**Optional, layout intent only (not a pixel gate):**

| File | Purpose |
|---|---|
| `the research notes` | Desktop chrome context (ignore right-hand widgets and banners) |
| `the research notes` | Same, narrower |
| `the research notes` | Dark-clock / light-page context |
| `the research notes` | Full mobile page (ignore out-of-scope banners) |

**Do not copy** `the research notes` (original bitmaps) or `the research notes` (original JS/CSS/HTML) into the product repo.

**How they reach the build machine**

1. On the research box, the files already exist under `the research notes`.
2. Copy only the PNG files listed above onto the build machine at `the project directory/fixtures/ref/` (same basenames). Use the file-transfer tool available to the agents (file copy, or a USB/AirDrop/scp path the project owner already uses). Do not commit them.
3. If the builder cannot reach the box, ask in chat for the three required PNGs to be placed in that folder, then continue. Unit tests do not need the PNGs.
4. Visual tests read `process.env.WMC_REF_DIR` or, by default, `fixtures/ref/`. If a required PNG is missing, the visual test **skips** and prints `visual check skipped: fixtures not present`. That satisfies D1 when fixtures are absent; the Pass 5 visual gate is then reported as skipped, not failed.
5. Confirm `fixtures/ref/` is in `.gitignore` before any commit that could add binaries.

Holiday numbers and geometry live in the spec and in this plan — they do not require a data file from `ref/`.

---

## Pass map

| Pass | Tasks | Acceptance IDs unlocked | After the pass |
|---|---|---|---|
| Pass 0 | Task 0 | D5 (workspace ready), D6 (`BASE_PATH` wired) started | Gate 0, pstack review, tag `pass-0` |
| Pass 1 | Tasks 1–5 | B1, B2, B3, B5, B11, B12 | Gate 1, pstack review, tag `pass-1` |
| Pass 2 | Tasks 6–10 | B4, B6, B7, B8, B9, B10 | Gate 2, pstack review, tag `pass-2` |
| Pass 3 | Tasks 11–16 | A2, C1, C2, C10 (unit-level) | Gate 3, pstack review, tag `pass-3` |
| Pass 4 | Tasks 17–21 | C5, C6, C7, C8, C9 (layout CSS), C11, §7 errors | Gate 4, pstack review, tag `pass-4` |
| Pass 5 | Tasks 22–23 | A1, C3, C4, C9 (visual if fixtures present), D1–D4, D6 | Gate 5, pstack review, tag `pass-5`. **Stop.** Ask the project owner before creating the GitHub repo or publishing. |

Each pass gate lists exact commands and expected output for the quality gate. "pstack review" means: inspect `git log pass-(N-1)..HEAD` and `git diff pass-(N-1)..HEAD` (for Pass 0, review the whole `feat/v1` history) against that pass's acceptance IDs and the Global Constraints; record pass/fail notes; tag `pass-N` only if the commands and the review are both clean. If a command fails, send the failure back to the builder and do not start the next pass.

---


# Pass 0 — Scaffold

### Task 0: Vite + TypeScript + Vitest scaffold

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `src/main.ts`, `src/styles.css`, `src/clockPort.ts`, `tests/helpers.ts`, `tests/clockPort.test.ts`, `scripts/check-branding.mjs`, `.gitignore`, `README.md` (stub)
- Test: `tests/clockPort.test.ts`

**Interfaces:**
- Consumes: nothing
- Produces:
  - `export interface ClockPort { now(): number }`
  - `export function systemNow(): number`
  - `export function fixedClock(epochMs: number): ClockPort`
  - `export function utcMs(iso: string): number` in `tests/helpers.ts`

- [ ] **Step 1: Create the repo directory and branch**

```bash
mkdir -p the project directory
cd the project directory
# If the directory already has a different project, stop and ask the project owner. Do not use any other machine.
git init -b main
git checkout -b feat/v1
```

- [ ] **Step 2: Scaffold with npm (no paid services, one install at a time)**

```bash
cd the project directory
npm create vite@latest . -- --template vanilla-ts
npm install
npm install -D vitest jsdom happy-dom
```

If `npm create` refuses a non-empty directory, create the same `vanilla-ts` layout by hand: `index.html`, `src/main.ts`, `src/style.css` renamed to `src/styles.css`, `tsconfig.json`, `vite.config.ts`, `package.json`. Do not add React, Vue, or other frameworks. Do not add analytics packages.

- [ ] **Step 3: Write config so `BASE_PATH` and Vitest work**

`vite.config.ts`:

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  base: process.env.BASE_PATH || "/",
  test: {
    environment: "happy-dom",
    include: ["tests/**/*.test.ts"],
  },
});
```

`package.json` scripts (keep Vite's other fields; set the name to `world-market-clock`):

```json
{
  "name": "world-market-clock",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "preview": "vite preview",
    "test": "vitest run",
    "test:watch": "vitest",
    "check:branding": "node scripts/check-branding.mjs"
  }
}
```

`.gitignore` must include:

```
node_modules
dist
fixtures/ref
.DS_Store
```

`index.html` title: `World Market Clock`. Body: `<div id="app"></div>` and `<script type="module" src="/src/main.ts"></script>`.

- [ ] **Step 4: Write the failing ClockPort test**

`src/clockPort.ts` — leave it empty or missing for the red step.

`tests/helpers.ts`:

```ts
export function utcMs(iso: string): number {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) throw new Error(`invalid instant: ${iso}`);
  return ms;
}
```

`tests/clockPort.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { fixedClock, systemNow } from "../src/clockPort";
import { utcMs } from "./helpers";

describe("ClockPort", () => {
  it("fixedClock returns the injected epoch ms", () => {
    const instant = utcMs("2026-11-27T03:55:04Z");
    const clock = fixedClock(instant);
    expect(clock.now()).toBe(instant);
    expect(clock.now()).toBe(instant);
  });

  it("systemNow returns a finite number", () => {
    const n = systemNow();
    expect(Number.isFinite(n)).toBe(true);
  });
});
```

- [ ] **Step 5: Run test to verify it fails**

Run: `npm test -- tests/clockPort.test.ts`

Expected: FAIL, exit code non-zero, message that `fixedClock` or `../src/clockPort` cannot be resolved or is not exported.

- [ ] **Step 6: Write minimal implementation**

`src/clockPort.ts`:

```ts
export interface ClockPort {
  now(): number;
}

export function systemNow(): number {
  return Date.now();
}

export function fixedClock(epochMs: number): ClockPort {
  return { now: () => epochMs };
}
```

`src/main.ts` — leave a stub that does not call a time API:

```ts
import "./styles.css";

const root = document.getElementById("app");
if (root) {
  root.textContent = "World Market Clock";
}
```

`scripts/check-branding.mjs` (usable stub; Task 22 tightens it if needed):

```js
import { execSync } from "node:child_process";

const pattern = "a reference market-hours clock|a reference market-hours clock|a reference market-hours clock";
try {
  const out = execSync(
    `git grep -i -E '${pattern}' -- ':!fixtures' ':!node_modules' ':!dist' || true`,
    { encoding: "utf8" }
  );
  if (out.trim()) {
    console.error("Forbidden reference branding found:\n" + out);
    process.exit(1);
  }
  console.log("branding check ok");
} catch (err) {
  // git grep returns 1 when there are no matches; treat empty as success
  if (err.status === 1 && !String(err.stdout || "").trim()) {
    console.log("branding check ok");
    process.exit(0);
  }
  throw err;
}
```

Note: `git grep` with no matches exits 1. The `|| true` inside `execSync` can hide real hits if written carelessly. Prefer calling `git grep -i -E ...` without `|| true` and treat exit 1 + empty stdout as success, exit 0 + any stdout as failure (matches found). Use this behaviour:

```js
import { spawnSync } from "node:child_process";

const result = spawnSync(
  "git",
  ["grep", "-i", "-E", "a reference market-hours clock|a reference market-hours clock|a reference market-hours clock", "--", ":!fixtures", ":!node_modules", ":!dist"],
  { encoding: "utf8" }
);
if (result.status === 0 && result.stdout.trim()) {
  console.error("Forbidden reference branding found:\n" + result.stdout);
  process.exit(1);
}
if (result.status !== 0 && result.status !== 1) {
  console.error(result.stderr || "git grep failed");
  process.exit(1);
}
console.log("branding check ok");
```

Replace the first script sketch with this `spawnSync` version.

README stub must include: project name World Market Clock; path `the project directory`; “no paid services”; “Holiday coverage: 2026 only” will be expanded in Task 23. Do not name the reference site.

- [ ] **Step 7: Run tests and a build to verify they pass**

Run: `npm test -- tests/clockPort.test.ts`

Expected: PASS, 2 tests, exit 0.

Run: `npm run build`

Expected: exit 0, a `dist/` directory. Then `rm -rf dist` is fine; do not commit `dist/`.

Run: `BASE_PATH=/world-market-clock/ npm run build && grep -R --fixed-strings "/world-market-clock/" dist/index.html | head`

Expected: `dist/index.html` references assets under `/world-market-clock/`, not root-only `/assets/` without the prefix. Then `rm -rf dist`.

- [ ] **Step 8: Commit**

```bash
git add package.json package-lock.json vite.config.ts tsconfig.json tsconfig*.json index.html src tests scripts .gitignore README.md
git add -u
git status
git commit -m "chore: scaffold Vite TypeScript Vitest app for World Market Clock"
```

Do not add `node_modules/` or `dist/`.

**Done when:** `npm test` passes the ClockPort tests, `BASE_PATH` is honoured in the build, branch is `feat/v1`, first commit is on the build machine at `the project directory`.

**Acceptance:** D5 (workspace), D6 started (configurable base).

---

### Pass 0 gate (the quality gate)

On the build machine, `cd the project directory`, branch `feat/v1`. One command at a time.

1. `git branch --show-current && pwd`
   Expected: `feat/v1` and the project folder (any name).
2. `npm test`
   Expected: exit 0; ClockPort tests pass.
3. `BASE_PATH=/world-market-clock/ npm run build`
   Expected: exit 0; `dist/index.html` exists; asset URLs include `/world-market-clock/`.
4. `npm run check:branding`
   Expected: `branding check ok`, exit 0.
5. pstack review of the scaffold (no forbidden names, no paid deps in `package.json`, npm only). If clean, `git tag pass-0`.

---

# Pass 1 — Session math: markets, holidays, open/closed

### Task 1: Shared types

**Files:**
- Create: `src/session/types.ts`
- Test: `tests/types.test.ts` (a compile/shape smoke test; optional if Task 2's compile covers it — still add the file so the exported names are locked)

**Interfaces:**
- Consumes: nothing
- Produces the types below (later tasks must use these exact names)

```ts
export type MarketId =
  | "wellington"
  | "sydney"
  | "tokyo"
  | "singapore"
  | "shanghai"
  | "hongkong"
  | "mumbai"
  | "dubai"
  | "moscow"
  | "riyadh"
  | "johannesburg"
  | "zurich"
  | "frankfurt"
  | "london"
  | "saopaulo"
  | "newyork"
  | "toronto"
  | "chicago";

export interface LocalYmd {
  year: number;
  month: number; // 1–12
  day: number;
}

export interface HolidayProvider {
  isHoliday(marketId: MarketId, localDate: LocalYmd): boolean;
  yearsCovered(): readonly number[];
}

export interface Ring {
  inner: number;
  outer: number;
}

export interface Market {
  id: MarketId;
  city: string;
  venueLabel: string;
  arcLabel: string;
  ianaTz: string;
  openSeconds: number;
  closeSeconds: number;
  weekend: readonly number[]; // 0 = Sunday … 6 = Saturday
  ring: Ring;
  hasDot: boolean;
}

export type ThemeName = "light" | "dark";

export interface Settings {
  theme: ThemeName;
  utcOffset: string; // token such as "+7" or "+5:30"
  miniClocks: MarketId[];
}

export type OverlapZone = 1 | 2 | 3 | 4 | 5;
```

- [ ] **Step 1: Write a failing test that imports the types module**

`tests/types.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import type { HolidayProvider, Market, MarketId } from "../src/session/types";

describe("types", () => {
  it("exports a MarketId union usable at runtime via a satisfies check in markets tests", () => {
    const id: MarketId = "london";
    expect(id).toBe("london");
    const _keep: Partial<Market> & Partial<HolidayProvider> = {};
    expect(_keep).toEqual({});
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/types.test.ts`

Expected: FAIL because `src/session/types.ts` does not exist.

- [ ] **Step 3: Write `src/session/types.ts` with the exact interfaces above**

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/types.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/session/types.ts tests/types.test.ts
git commit -m "feat: add session types for markets and holidays"
```

**Done when:** the types file exists with the signatures above.

**Acceptance:** foundation for all B-series tests.

---

### Task 2: Market catalogue (hours, rings, labels, IANA)

**Files:**
- Create: `src/session/markets.ts`
- Test: `tests/markets.test.ts`

**Interfaces:**
- Consumes: `Market`, `MarketId` from `src/session/types.ts`
- Produces: `export const MARKETS: readonly Market[]` (length 18, one of each `MarketId`); `export function marketById(id: MarketId): Market`

- [ ] **Step 1: Write the failing tests**

`tests/markets.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { MARKETS, marketById } from "../src/session/markets";
import type { MarketId } from "../src/session/types";

const SECONDS: Record<MarketId, { open: number; close: number }> = {
  wellington: { open: 36000, close: 60300 },
  sydney: { open: 36000, close: 57600 },
  tokyo: { open: 32400, close: 54000 },
  singapore: { open: 32400, close: 61200 },
  shanghai: { open: 34200, close: 54000 },
  hongkong: { open: 34200, close: 57600 },
  mumbai: { open: 33300, close: 55800 },
  dubai: { open: 36000, close: 53100 },
  moscow: { open: 35400, close: 67140 },
  riyadh: { open: 36000, close: 55200 },
  johannesburg: { open: 32400, close: 61200 },
  zurich: { open: 32400, close: 63000 },
  frankfurt: { open: 32400, close: 63000 },
  london: { open: 28800, close: 59100 },
  saopaulo: { open: 36000, close: 60900 },
  newyork: { open: 34200, close: 57600 },
  toronto: { open: 34200, close: 57600 },
  chicago: { open: 30600, close: 54000 },
};

const LABELS: Record<MarketId, string> = {
  wellington: "NZX - WELLINGTON",
  sydney: "ASX - SYDNEY",
  tokyo: "JPX - TOKYO",
  singapore: "SGX - SINGAPORE",
  shanghai: "SSE - SHANGHAI",
  hongkong: "HKEX - HONG KONG",
  mumbai: "NSE - MUMBAI",
  dubai: "DFM - DUBAI",
  moscow: "MOEX - MOSCOW",
  riyadh: "TADAWUL - RIYADH",
  johannesburg: "JSE - JOHANNESBURG",
  zurich: "SIX - ZURICH",
  frankfurt: "FWB - FRANKFURT",
  london: "LSE - LONDON",
  saopaulo: "BM&FBOVESPA - SÃO PAULO",
  newyork: "NYSE, NASDAQ - NEW YORK",
  toronto: "TSX - TORONTO",
  chicago: "NYSE - CHICAGO",
};

const IANA: Record<MarketId, string> = {
  wellington: "Pacific/Auckland",
  sydney: "Australia/Sydney",
  tokyo: "Asia/Tokyo",
  singapore: "Asia/Singapore",
  shanghai: "Asia/Shanghai",
  hongkong: "Asia/Hong_Kong",
  mumbai: "Asia/Kolkata",
  dubai: "Asia/Dubai",
  moscow: "Europe/Moscow",
  riyadh: "Asia/Riyadh",
  johannesburg: "Africa/Johannesburg",
  zurich: "Europe/Zurich",
  frankfurt: "Europe/Berlin",
  london: "Europe/London",
  saopaulo: "America/Sao_Paulo",
  newyork: "America/New_York",
  toronto: "America/Toronto",
  chicago: "America/Chicago",
};

const RINGS: Record<MarketId, { inner: number; outer: number }> = {
  wellington: { inner: 220, outer: 234 },
  saopaulo: { inner: 220, outer: 234 },
  dubai: { inner: 220, outer: 234 },
  sydney: { inner: 202, outer: 216 },
  chicago: { inner: 202, outer: 216 },
  riyadh: { inner: 202, outer: 216 },
  mumbai: { inner: 184, outer: 198 },
  toronto: { inner: 184, outer: 198 },
  newyork: { inner: 164, outer: 180 },
  singapore: { inner: 164, outer: 180 },
  hongkong: { inner: 147, outer: 162 },
  johannesburg: { inner: 129, outer: 144 },
  shanghai: { inner: 129, outer: 144 },
  tokyo: { inner: 111, outer: 126 },
  moscow: { inner: 111, outer: 126 },
  frankfurt: { inner: 94, outer: 108 },
  zurich: { inner: 76, outer: 90 },
  london: { inner: 59, outer: 73 },
};

const DOTS: MarketId[] = [
  "wellington",
  "sydney",
  "singapore",
  "hongkong",
  "shanghai",
  "tokyo",
  "riyadh",
  "london",
  "newyork",
];

describe("MARKETS catalogue", () => {
  it("has exactly 18 unique markets", () => {
    expect(MARKETS).toHaveLength(18);
    expect(new Set(MARKETS.map((m) => m.id)).size).toBe(18);
  });

  it("matches open/close seconds including London 16:25, Moscow 09:50–18:39, Dubai 14:45, São Paulo 16:55, Chicago 08:30–15:00", () => {
    for (const [id, sec] of Object.entries(SECONDS) as [MarketId, { open: number; close: number }][]) {
      const m = marketById(id);
      expect(m.openSeconds, id).toBe(sec.open);
      expect(m.closeSeconds, id).toBe(sec.close);
    }
  });

  it("uses the specified labels, IANA zones, rings, weekends, and dots", () => {
    for (const m of MARKETS) {
      expect(m.arcLabel).toBe(LABELS[m.id]);
      expect(m.ianaTz).toBe(IANA[m.id]);
      expect(m.ring).toEqual(RINGS[m.id]);
      if (m.id === "dubai" || m.id === "riyadh") {
        expect([...m.weekend].sort()).toEqual([5, 6]);
      } else {
        expect([...m.weekend].sort()).toEqual([0, 6]);
      }
      expect(m.hasDot).toBe(DOTS.includes(m.id));
    }
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/markets.test.ts`

Expected: FAIL, `MARKETS` / `marketById` not found.

- [ ] **Step 3: Write `src/session/markets.ts`**

Implement `MARKETS` as a `as const` satisfies `readonly Market[]` array with every field for all 18 rows, using the tables in the test above (those tables are the spec). `marketById` looks up by `id` and throws if missing.

Weekend: Dubai and Riyadh `[5, 6]`; all others `[0, 6]`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/markets.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/session/markets.ts tests/markets.test.ts
git commit -m "feat: add 18-market catalogue with hours and IANA zones"
```

**Done when:** B2 data is encoded and tested (status logic is Task 4).

**Acceptance:** B2 (data).

---


### Task 3: Holiday provider and 2026 data file

**Files:**
- Create: `src/session/holidays.json`, `src/session/holidayProvider.ts`
- Modify: `tsconfig.json` (set `"resolveJsonModule": true` and `"esModuleInterop": true` if not already set)
- Test: `tests/holidays.test.ts`

**Interfaces:**
- Consumes: `HolidayProvider`, `MarketId`, `LocalYmd`
- Produces:
  - `export class StaticHolidayProvider implements HolidayProvider`
  - Constructor: `constructor(data: Record<string, Partial<Record<MarketId, string[]>>> | { "2026": ... })`
  - `isHoliday(marketId: MarketId, localDate: LocalYmd): boolean`
  - `yearsCovered(): readonly number[]`
  - `export const defaultHolidays: StaticHolidayProvider` loaded from `holidays.json`

- [ ] **Step 1: Write the failing tests**

`tests/holidays.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { defaultHolidays, StaticHolidayProvider } from "../src/session/holidayProvider";
import { MARKETS } from "../src/session/markets";
import type { MarketId } from "../src/session/types";
import holidays from "../src/session/holidays.json";

describe("StaticHolidayProvider", () => {
  it("reports 2026 as the only covered year", () => {
    expect(defaultHolidays.yearsCovered()).toEqual([2026]);
  });

  it("returns false and does not throw for 2027-01-01 on every market", () => {
    for (const m of MARKETS) {
      expect(defaultHolidays.isHoliday(m.id, { year: 2027, month: 1, day: 1 })).toBe(false);
    }
  });

  it("lists every 2026 date in the data file as a holiday, and a neighbouring weekday as not", () => {
    const yearData = (holidays as { "2026": Record<string, string[]> })["2026"];
    for (const m of MARKETS) {
      const dates = yearData[m.id];
      expect(dates?.length, m.id).toBeGreaterThan(0);
      for (const iso of dates) {
        const [y, mo, d] = iso.split("-").map(Number);
        expect(defaultHolidays.isHoliday(m.id, { year: y, month: mo, day: d }), `${m.id} ${iso}`).toBe(true);
      }
    }
    // Neighbouring non-holiday: New York 2026-01-02 (Friday after New Year's Day)
    expect(defaultHolidays.isHoliday("newyork", { year: 2026, month: 1, day: 2 })).toBe(false);
  });

  it("treats an empty provider as having no holidays", () => {
    const empty = new StaticHolidayProvider({});
    expect(empty.yearsCovered()).toEqual([]);
    expect(empty.isHoliday("london", { year: 2026, month: 1, day: 1 })).toBe(false);
  });
});
```

Enable JSON imports in the Vitest/TS config if the test cannot import the JSON.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/holidays.test.ts`

Expected: FAIL (module not found).

- [ ] **Step 3: Add `holidays.json` and the provider**

Create `src/session/holidays.json` by copying the JSON object from the design spec §4.5 **verbatim** (top-level key `"2026"`, all 18 market ids, every listed ISO date). Do not add a `"2027"` key. Do not drop or invent dates.

`src/session/holidayProvider.ts`:

```ts
import type { HolidayProvider, LocalYmd, MarketId } from "./types";
import raw from "./holidays.json";

type HolidayFile = Record<string, Partial<Record<MarketId, string[]>>>;

function ymdKey(d: LocalYmd): string {
  const mo = String(d.month).padStart(2, "0");
  const day = String(d.day).padStart(2, "0");
  return `${d.year}-${mo}-${day}`;
}

export class StaticHolidayProvider implements HolidayProvider {
  private readonly years: number[];
  private readonly sets: Map<number, Map<MarketId, Set<string>>>;

  constructor(data: HolidayFile) {
    this.sets = new Map();
    this.years = Object.keys(data)
      .map(Number)
      .filter((y) => Number.isInteger(y))
      .sort((a, b) => a - b);
    for (const year of this.years) {
      const byMarket = new Map<MarketId, Set<string>>();
      const block = data[String(year)] ?? {};
      for (const [id, dates] of Object.entries(block)) {
        byMarket.set(id as MarketId, new Set(dates ?? []));
      }
      this.sets.set(year, byMarket);
    }
  }

  yearsCovered(): readonly number[] {
    return this.years;
  }

  isHoliday(marketId: MarketId, localDate: LocalYmd): boolean {
    const yearMap = this.sets.get(localDate.year);
    if (!yearMap) return false;
    return yearMap.get(marketId)?.has(ymdKey(localDate)) ?? false;
  }
}

export const defaultHolidays = new StaticHolidayProvider(raw as HolidayFile);
```

If a missing year is queried, `isHoliday` returns false. A single `console.warn` per missing year per page load is allowed later in the app boot (Task 21); the provider itself may warn at most once per year via a module-level `Set`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/holidays.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/session/holidays.json src/session/holidayProvider.ts tests/holidays.test.ts tsconfig.json
git commit -m "feat: add 2026 static holiday provider"
```

**Done when:** B12 and the 2026 holiday membership tests pass. Closed-all-day during session is Task 5.

**Acceptance:** B12, B5 (data membership).

---

### Task 4: `isOpen` — exclusive hours, weekends, no lunch

**Files:**
- Create: `src/session/status.ts`
- Test: `tests/status.test.ts`

**Interfaces:**
- Consumes: `Market`, `HolidayProvider`, `LocalYmd`
- Produces:
  - `export function zonedParts(timeZone: string, instantMs: number): { year: number; month: number; day: number; hour: number; minute: number; second: number; weekday: number }`
  - `export function localYmd(market: Market, instantMs: number): LocalYmd`
  - `export function localSecondsOfDay(market: Market, instantMs: number): number`
  - `export function marketUtcOffsetMinutes(market: Market, instantMs: number): number`
  - `export function isOpen(market: Market, instantMs: number, holidays: HolidayProvider): boolean`

`weekday` is `0 = Sunday … 6 = Saturday`, in the market's zone.

- [ ] **Step 1: Write the failing tests**

`tests/status.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { MARKETS, marketById } from "../src/session/markets";
import { defaultHolidays } from "../src/session/holidayProvider";
import { isOpen, marketUtcOffsetMinutes } from "../src/session/status";
import type { Market } from "../src/session/types";

// 2026-06-10 and 2026-12-16 are Wednesdays.
const WEDNESDAYS = ["2026-06-10", "2026-12-16"];

function atLocal(market: Market, date: string, h: number, mi: number, s: number): number {
  const [y, mo, d] = date.split("-").map(Number);
  const noonUtc = Date.UTC(y, mo - 1, d, 12, 0, 0);
  const off = marketUtcOffsetMinutes(market, noonUtc);
  return Date.UTC(y, mo - 1, d, h, mi, s) - off * 60_000;
}

describe("isOpen hours and weekends", () => {
  it("is true strictly between open and close, false at the exact ends, on June and December Wednesdays", () => {
    for (const m of MARKETS) {
      for (const day of WEDNESDAYS) {
        const openH = Math.floor(m.openSeconds / 3600);
        const openM = Math.floor((m.openSeconds % 3600) / 60);
        const openS = m.openSeconds % 60;
        const closeH = Math.floor(m.closeSeconds / 3600);
        const closeM = Math.floor((m.closeSeconds % 3600) / 60);
        const closeS = m.closeSeconds % 60;
        const mid = atLocal(m, day, openH, openM, openS) + 60_000; // one minute after open
        expect(isOpen(m, atLocal(m, day, openH, openM, openS), defaultHolidays), `${m.id} ${day} exact open`).toBe(false);
        expect(isOpen(m, atLocal(m, day, openH, openM, openS) - 1000, defaultHolidays), `${m.id} ${day} 1s before open`).toBe(false);
        expect(isOpen(m, atLocal(m, day, openH, openM, openS) + 1000, defaultHolidays), `${m.id} ${day} 1s after open`).toBe(true);
        expect(isOpen(m, mid, defaultHolidays), `${m.id} ${day} mid`).toBe(true);
        expect(isOpen(m, atLocal(m, day, closeH, closeM, closeS) - 1000, defaultHolidays), `${m.id} ${day} 1s before close`).toBe(true);
        expect(isOpen(m, atLocal(m, day, closeH, closeM, closeS), defaultHolidays), `${m.id} ${day} exact close`).toBe(false);
        expect(isOpen(m, atLocal(m, day, closeH, closeM, closeS) + 1000, defaultHolidays), `${m.id} ${day} 1s after close`).toBe(false);
      }
    }
  });

  it("closes Dubai and Riyadh on Friday and Saturday, opens them on a non-holiday Sunday; others closed Sat–Sun and open Monday", () => {
    // 2026-06-14 Sunday, 2026-06-15 Monday, 2026-06-19 Friday, 2026-06-20 Saturday.
    const sun = "2026-06-14";
    const mon = "2026-06-15";
    const fri = "2026-06-19";
    const sat = "2026-06-20";
    for (const m of MARKETS) {
      const midH = Math.floor((m.openSeconds + 3600) / 3600);
      if (m.id === "dubai" || m.id === "riyadh") {
        expect(isOpen(m, atLocal(m, fri, midH, 0, 0), defaultHolidays), `${m.id} Friday`).toBe(false);
        expect(isOpen(m, atLocal(m, sat, midH, 0, 0), defaultHolidays), `${m.id} Saturday`).toBe(false);
        expect(isOpen(m, atLocal(m, sun, midH, 0, 0), defaultHolidays), `${m.id} Sunday`).toBe(true);
      } else {
        expect(isOpen(m, atLocal(m, sat, midH, 0, 0), defaultHolidays), `${m.id} Saturday`).toBe(false);
        expect(isOpen(m, atLocal(m, sun, midH, 0, 0), defaultHolidays), `${m.id} Sunday`).toBe(false);
        expect(isOpen(m, atLocal(m, mon, midH, 0, 0), defaultHolidays), `${m.id} Monday`).toBe(true);
      }
    }
  });

  it("keeps Tokyo, Hong Kong, Shanghai, and Singapore open through mid-session (no lunch)", () => {
    const tokyo = marketById("tokyo");
    // 2026-06-10 Wednesday 12:00 JST
    expect(isOpen(tokyo, atLocal(tokyo, "2026-06-10", 12, 0, 0), defaultHolidays)).toBe(true);
    for (const id of ["hongkong", "shanghai", "singapore"] as const) {
      const m = marketById(id);
      expect(isOpen(m, atLocal(m, "2026-06-10", 12, 0, 0), defaultHolidays), id).toBe(true);
    }
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/status.test.ts`

Expected: FAIL, `status` module not found.

- [ ] **Step 3: Write `src/session/status.ts`**

Use `Intl.DateTimeFormat` with `timeZone: market.ianaTz` and `formatToParts` to read year, month, day, hour, minute, second, weekday in that zone. Map weekday names to 0–6. Then:

```ts
export function isOpen(market: Market, instantMs: number, holidays: HolidayProvider): boolean {
  const parts = zonedParts(market.ianaTz, instantMs);
  if (market.weekend.includes(parts.weekday)) return false;
  if (holidays.isHoliday(market.id, { year: parts.year, month: parts.month, day: parts.day })) return false;
  const t = parts.hour * 3600 + parts.minute * 60 + parts.second;
  return market.openSeconds < t && t < market.closeSeconds;
}
```

`marketUtcOffsetMinutes` = (local wall time as UTC components − actual instant) / 60000, or equivalently compare `Date.UTC(y, mo-1, d, h, mi, s)` to `instantMs`.

Do not special-case lunch.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/status.test.ts`

Expected: PASS. If June/December offset guess is wrong around midnight, fix `atLocal` to compute the offset at the target local instant iteratively (apply offset, re-read local, adjust once). The production `isOpen` must use `zonedParts`, not the test helper.

- [ ] **Step 5: Commit**

```bash
git add src/session/status.ts tests/status.test.ts
git commit -m "feat: compute market open status from IANA local time"
```

**Done when:** B1, B3, B11 pass.

**Acceptance:** B1, B3, B11.

---

### Task 5: `isOpen` on holidays (closed all local day)

**Files:**
- Modify: `src/session/status.ts` only if Task 4 missed the holiday branch
- Test: `tests/holidays.test.ts` (append cases) or `tests/status.holidays.test.ts`

**Interfaces:**
- Consumes: `isOpen`, `defaultHolidays`, `MARKETS`
- Produces: no new API

- [ ] **Step 1: Write the failing tests (add to `tests/holidays.test.ts`)**

```ts
import { isOpen } from "../src/session/status";
import { marketById } from "../src/session/markets";
import { marketUtcOffsetMinutes } from "../src/session/status";

function atLocalId(id: MarketId, date: string, h: number, mi: number, s: number): number {
  const m = marketById(id);
  const [y, mo, d] = date.split("-").map(Number);
  const off = marketUtcOffsetMinutes(m, Date.UTC(y, mo - 1, d, 12, 0, 0));
  return Date.UTC(y, mo - 1, d, h, mi, s) - off * 60_000;
}

describe("isOpen on holidays", () => {
  it("is closed all local day on each 2026 holiday, even on a weekday, and open on a neighbouring non-holiday weekday during session", () => {
    const yearData = (holidays as { "2026": Record<string, string[]> })["2026"];
    for (const m of MARKETS) {
      for (const iso of yearData[m.id]) {
        const midHour = Math.floor((m.openSeconds + 60) / 3600);
        const midMin = Math.floor(((m.openSeconds + 60) % 3600) / 60);
        expect(isOpen(m, atLocalId(m.id, iso, midHour, midMin, 0), defaultHolidays), `${m.id} ${iso}`).toBe(false);
      }
    }
    // New York 2026-01-02 is a Friday, not a holiday, during session
    const ny = marketById("newyork");
    expect(isOpen(ny, atLocalId("newyork", "2026-01-02", 10, 0, 0), defaultHolidays)).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails if the holiday branch is missing**

Run: `npm test -- tests/holidays.test.ts`

Expected: If Task 4 already checks holidays, this may already PASS — that is acceptable. If it fails, do not skip; fix `isOpen`.

- [ ] **Step 3: Implement the holiday branch if needed** (already shown in Task 4)

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/holidays.test.ts tests/status.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add tests/holidays.test.ts src/session/status.ts
git commit -m "test: close markets all day on 2026 holidays"
```

**Done when:** B5 is green.

**Acceptance:** B5.

---

### Pass 1 gate (the quality gate)

On the build machine, `cd the project directory`, branch `feat/v1`. One command at a time.

1. `npm test -- tests/markets.test.ts tests/holidays.test.ts tests/status.test.ts tests/types.test.ts tests/clockPort.test.ts`
   Expected: exit 0; all tests PASS. This covers B1, B2, B3, B5, B11, B12.
2. `git grep -c '"2027"' src/session/holidays.json || true`
   Expected: no 2027 holiday block (no matches, or only a comment which must not exist in JSON).
3. pstack review of `git diff pass-0..HEAD`: session math has no DOM imports; 18 markets; exclusive open; no lunch. If clean, `git tag pass-1`.

---


# Pass 2 — DST, frozen instant, overlaps, angles

### Task 6: IANA DST offsets (B4)

**Files:**
- Modify: `src/session/status.ts` only if `marketUtcOffsetMinutes` is wrong
- Test: `tests/dst.test.ts`

**Interfaces:**
- Consumes: `marketUtcOffsetMinutes`, `isOpen`, `marketById`, `defaultHolidays`
- Produces: no new API (offset function already specified in Task 4)

- [ ] **Step 1: Write the failing tests**

`tests/dst.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { marketById } from "../src/session/markets";
import { defaultHolidays } from "../src/session/holidayProvider";
import { isOpen, marketUtcOffsetMinutes } from "../src/session/status";
import { utcMs } from "./helpers";

describe("DST offsets", () => {
  it("New York is UTC−5 in January 2026 and UTC−4 in July 2026", () => {
    const ny = marketById("newyork");
    expect(marketUtcOffsetMinutes(ny, utcMs("2026-01-15T12:00:00Z"))).toBe(-300);
    expect(marketUtcOffsetMinutes(ny, utcMs("2026-07-15T12:00:00Z"))).toBe(-240);
  });

  it("New York is closed at 09:29 and open at 09:31 local on Wednesday 2026-03-11 (after the second Sunday in March)", () => {
    const ny = marketById("newyork");
    // 2026-03-11 is in EDT (UTC−4). 09:29 EDT = 13:29 UTC; 09:31 EDT = 13:31 UTC.
    expect(isOpen(ny, utcMs("2026-03-11T13:29:00Z"), defaultHolidays)).toBe(false);
    expect(isOpen(ny, utcMs("2026-03-11T13:31:00Z"), defaultHolidays)).toBe(true);
  });

  it("London is UTC+1 in July 2026 and UTC+0 in January 2027", () => {
    const lon = marketById("london");
    expect(marketUtcOffsetMinutes(lon, utcMs("2026-07-15T12:00:00Z"))).toBe(60);
    expect(marketUtcOffsetMinutes(lon, utcMs("2027-01-15T12:00:00Z"))).toBe(0);
  });

  it("Sydney is UTC+11 in January 2026 and UTC+10 in June 2026; Wellington is +13 then +12", () => {
    const syd = marketById("sydney");
    const wel = marketById("wellington");
    expect(marketUtcOffsetMinutes(syd, utcMs("2026-01-15T12:00:00Z"))).toBe(11 * 60);
    expect(marketUtcOffsetMinutes(syd, utcMs("2026-06-15T12:00:00Z"))).toBe(10 * 60);
    expect(marketUtcOffsetMinutes(wel, utcMs("2026-01-15T12:00:00Z"))).toBe(13 * 60);
    expect(marketUtcOffsetMinutes(wel, utcMs("2026-06-15T12:00:00Z"))).toBe(12 * 60);
  });

  it("São Paulo stays UTC−3 in January and July 2026", () => {
    const sp = marketById("saopaulo");
    expect(marketUtcOffsetMinutes(sp, utcMs("2026-01-15T12:00:00Z"))).toBe(-180);
    expect(marketUtcOffsetMinutes(sp, utcMs("2026-07-15T12:00:00Z"))).toBe(-180);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/dst.test.ts`

Expected: FAIL if offsets are wrong or `marketUtcOffsetMinutes` is missing. If Task 4 already implemented IANA correctly, this may PASS — still add and keep the file.

- [ ] **Step 3: Fix `marketUtcOffsetMinutes` if needed**

Compute offset as `(Date.UTC(year, month-1, day, hour, minute, second) - instantMs) / 60000` from `zonedParts`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/dst.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add tests/dst.test.ts src/session/status.ts
git commit -m "test: assert 2026 IANA daylight-saving offsets"
```

**Done when:** B4 is green.

**Acceptance:** B4.

---

### Task 7: Frozen instant 2026-11-27 03:55:04 UTC (B6)

**Files:**
- Test: `tests/frozen.test.ts`
- Modify: none unless a status bug is found

**Interfaces:**
- Consumes: `isOpen`, `MARKETS`, `defaultHolidays`, `utcMs`
- Produces: `export const FROZEN_UTC_MS` in `tests/helpers.ts` equal to `utcMs("2026-11-27T03:55:04Z")`

- [ ] **Step 1: Write the failing test**

Add to `tests/helpers.ts`:

```ts
export const FROZEN_UTC_MS = utcMs("2026-11-27T03:55:04Z");
export const FROZEN_DISPLAY_OFFSET_MINUTES = 7 * 60;
```

`tests/frozen.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { MARKETS } from "../src/session/markets";
import { defaultHolidays } from "../src/session/holidayProvider";
import { isOpen } from "../src/session/status";
import { FROZEN_UTC_MS } from "./helpers";

const OPEN: string[] = ["sydney", "tokyo", "singapore", "shanghai", "hongkong", "mumbai"];
const CLOSED: string[] = [
  "wellington",
  "dubai",
  "moscow",
  "riyadh",
  "johannesburg",
  "zurich",
  "frankfurt",
  "london",
  "saopaulo",
  "newyork",
  "toronto",
  "chicago",
];

describe("frozen instant 2026-11-27 03:55:04 UTC", () => {
  it("marks the expected markets open and closed (Wellington closed past 16:45 NZDT)", () => {
    for (const m of MARKETS) {
      const open = isOpen(m, FROZEN_UTC_MS, defaultHolidays);
      if (OPEN.includes(m.id)) expect(open, m.id).toBe(true);
      else if (CLOSED.includes(m.id)) expect(open, m.id).toBe(false);
      else throw new Error(`unlisted market ${m.id}`);
    }
  });
});
```

Follow this table, not a reference screenshot, if Wellington appears open in a PNG.

- [ ] **Step 2: Run test to verify it fails** (only if status is wrong)

Run: `npm test -- tests/frozen.test.ts`

Expected: PASS if Tasks 4–6 are correct; otherwise FAIL and fix `status.ts`. Do not change expected open/closed to match a bitmap.

- [ ] **Step 3: Fix only if failing**

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/frozen.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add tests/frozen.test.ts tests/helpers.ts src/session/status.ts
git commit -m "test: freeze Friday 27 Nov 2026 03:55 UTC open and closed set"
```

**Done when:** B6 is green; Wellington is closed.

**Acceptance:** B6.

---

### Task 8: Overlap helper (B7)

**Files:**
- Create: `src/session/overlaps.ts`
- Test: `tests/overlaps.test.ts`

**Interfaces:**
- Consumes: `OverlapZone`; New York DST via `marketById("newyork")` and `marketUtcOffsetMinutes`
- Produces: `export function activeOverlapZones(instantMs: number): OverlapZone[]`

Windows are exclusive, in **UTC** seconds of day (use UTC hours/minutes/seconds of `instantMs`, not the display zone):

- Zone 1: 00:00–02:00 always
- Zone 2: 07:00–11:00 always
- Zone 3: 12:30–17:00 always
- Zone 4: 19:00–20:00 when NY DST is on; 19:00–21:00 when NY DST is off, plus zone 5 for that longer winter window

"NY DST on" means `marketUtcOffsetMinutes(newyork, instantMs) === -240` (UTC−4). Off means `=== -300` in winter (or whatever IANA returns that is not the DST offset). Use: DST on if the New York offset at that instant is greater than −5 hours (i.e. −4).

- [ ] **Step 1: Write the failing tests**

`tests/overlaps.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { activeOverlapZones } from "../src/session/overlaps";
import { utcMs } from "./helpers";

describe("activeOverlapZones", () => {
  it("maps the specified UTC instants to zones", () => {
    expect(activeOverlapZones(utcMs("2026-06-10T01:00:00Z"))).toEqual([1]);
    expect(activeOverlapZones(utcMs("2026-06-10T09:00:00Z"))).toEqual([2]);
    expect(activeOverlapZones(utcMs("2026-06-10T14:00:00Z"))).toEqual([3]);
    expect(activeOverlapZones(utcMs("2026-01-15T19:30:00Z")).sort()).toEqual([4, 5]);
    expect(activeOverlapZones(utcMs("2026-07-15T19:30:00Z"))).toEqual([4]);
    expect(activeOverlapZones(utcMs("2026-11-27T03:55:04Z"))).toEqual([]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/overlaps.test.ts`

Expected: FAIL, module not found.

- [ ] **Step 3: Write `src/session/overlaps.ts`**

```ts
import type { OverlapZone } from "./types";
import { marketById } from "./markets";
import { marketUtcOffsetMinutes } from "./status";

export function activeOverlapZones(instantMs: number): OverlapZone[] {
  const d = new Date(instantMs);
  const sec = d.getUTCHours() * 3600 + d.getUTCMinutes() * 60 + d.getUTCSeconds();
  const zones: OverlapZone[] = [];
  if (0 < sec && sec < 7200) zones.push(1);
  if (25200 < sec && sec < 39600) zones.push(2);
  if (45000 < sec && sec < 61200) zones.push(3);
  const ny = marketById("newyork");
  const dstOn = marketUtcOffsetMinutes(ny, instantMs) > -5 * 60;
  if (dstOn) {
    if (68400 < sec && sec < 72000) zones.push(4);
  } else if (68400 < sec && sec < 75600) {
    zones.push(4, 5);
  }
  return zones;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/overlaps.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/session/overlaps.ts tests/overlaps.test.ts
git commit -m "feat: add UTC overlap-zone helper"
```

**Done when:** B7 is green.

**Acceptance:** B7.

---

### Task 9: Hand angles and display-zone arc rotation (B8, B9)

**Files:**
- Create: `src/session/angles.ts`, `src/session/offsets.ts`
- Test: `tests/geometry.test.ts`

**Interfaces:**
- Consumes: `Market`, `marketUtcOffsetMinutes`, `isOpen`
- Produces:
  - `export function positiveMod(n: number, m: number): number`
  - `export function displayParts(instantMs: number, displayOffsetMinutes: number): { hour: number; minute: number; second: number; fractionalHours: number; fractionalMinutes: number }`
  - `export function handAngles(instantMs: number, displayOffsetMinutes: number): { hourDeg: number; minuteDeg: number; secondDeg: number }`
  - `export function arcSweepDeg(market: Market): number`
  - `export function arcStartDeg(market: Market, instantMs: number, displayOffsetMinutes: number): number`
  - `export const OFFSET_TOKENS: readonly string[]` and `parseOffsetToken` / `formatOffsetToken` in `offsets.ts` (tokens used more in Task 17; define the list now so angle tests can use `+7`)

Angle formula, 0° at 12 o'clock (numeral 24), clockwise:

`hourDeg = 360 * (fractionalHours / 24)`  
`minuteDeg = 360 * (fractionalMinutes / 60)`  
`secondDeg = 360 * (seconds / 60)`

`arcStartDeg = positiveMod(marketOpenUtcSeconds + displayOffsetSeconds, 86400) / 86400 * 360`  
where `marketOpenUtcSeconds = positiveMod(market.openSeconds - marketUtcOffsetMinutes(market, instant) * 60, 86400)`.

Do **not** also rotate a parent group by the display offset (that would double-shift).

- [ ] **Step 1: Write the failing tests**

`tests/geometry.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { arcStartDeg, handAngles } from "../src/session/angles";
import { isOpen } from "../src/session/status";
import { defaultHolidays } from "../src/session/holidayProvider";
import { marketById } from "../src/session/markets";
import { FROZEN_UTC_MS } from "./helpers";

const PLUS7 = 7 * 60;
const PLUS0 = 0;

describe("handAngles", () => {
  it("matches 10:55:04 in UTC+7 within 0.1 degrees", () => {
    const a = handAngles(FROZEN_UTC_MS, PLUS7);
    const hour = 360 * (10 + 55 / 60 + 4 / 3600) / 24;
    const minute = 360 * (55 + 4 / 60) / 60;
    const second = 360 * 4 / 60;
    expect(a.hourDeg).toBeCloseTo(hour, 1);
    expect(a.minuteDeg).toBeCloseTo(minute, 1);
    expect(a.secondDeg).toBeCloseTo(second, 1);
  });
});

describe("display timezone vs status", () => {
  it("does not change open/closed when the display offset changes, and rotates arcs by 360 * Δminutes / 1440", () => {
    const tokyo = marketById("tokyo");
    expect(isOpen(tokyo, FROZEN_UTC_MS, defaultHolidays)).toBe(true);
    const start7 = arcStartDeg(tokyo, FROZEN_UTC_MS, PLUS7);
    const start0 = arcStartDeg(tokyo, FROZEN_UTC_MS, PLUS0);
    const deltaDeg = 360 * ((PLUS0 - PLUS7) / 1440);
    expect(positiveModForTest(start0 - start7, 360)).toBeCloseTo(positiveModForTest(deltaDeg, 360), 5);
  });
});

function positiveModForTest(n: number, m: number): number {
  return ((n % m) + m) % m;
}
```

Import `positiveMod` from `angles.ts` in the test instead of a local helper once it exists (use the exported function in the assert).

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/geometry.test.ts`

Expected: FAIL, module not found.

- [ ] **Step 3: Write `src/session/angles.ts`**

```ts
import type { Market } from "./types";
import { marketUtcOffsetMinutes } from "./status";

export function positiveMod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

export function displayParts(instantMs: number, displayOffsetMinutes: number) {
  const shifted = instantMs + displayOffsetMinutes * 60_000;
  const d = new Date(shifted);
  const hour = d.getUTCHours();
  const minute = d.getUTCMinutes();
  const second = d.getUTCSeconds();
  const fractionalMinutes = minute + second / 60;
  const fractionalHours = hour + fractionalMinutes / 60;
  return { hour, minute, second, fractionalHours, fractionalMinutes };
}

export function handAngles(instantMs: number, displayOffsetMinutes: number) {
  const p = displayParts(instantMs, displayOffsetMinutes);
  return {
    hourDeg: 360 * (p.fractionalHours / 24),
    minuteDeg: 360 * (p.fractionalMinutes / 60),
    secondDeg: 360 * (p.second / 60),
  };
}

export function arcSweepDeg(market: Market): number {
  return ((market.closeSeconds - market.openSeconds) / 86400) * 360;
}

export function arcStartDeg(market: Market, instantMs: number, displayOffsetMinutes: number): number {
  const openUtc = positiveMod(market.openSeconds - marketUtcOffsetMinutes(market, instantMs) * 60, 86400);
  const displaySeconds = positiveMod(openUtc + displayOffsetMinutes * 60, 86400);
  return (displaySeconds / 86400) * 360;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/geometry.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/session/angles.ts tests/geometry.test.ts
git commit -m "feat: compute hand and arc angles in the display zone"
```

**Done when:** B8 and B9 are green.

**Acceptance:** B8, B9.

---

### Task 10: Prove a test can fail (B10)

**Files:**
- Modify temporarily: `src/session/markets.ts` (London `closeSeconds`)
- Modify permanently: `tests/markets.test.ts` (a short comment that B10 was performed)
- Test: existing B2 test in `tests/markets.test.ts`

**Interfaces:**
- Consumes: existing B2 test
- Produces: no API change

- [ ] **Step 1: Temporarily break London close**

In `src/session/markets.ts`, set London `closeSeconds` to `59400` (16:30) instead of `59100` (16:25). Do not commit this change.

- [ ] **Step 2: Run the B2 test and confirm it fails**

Run: `npm test -- tests/markets.test.ts`

Expected: FAIL, London close expected `59100` but received `59400`.

- [ ] **Step 3: Revert London close to `59100`**

- [ ] **Step 4: Run the test and confirm it passes again**

Run: `npm test -- tests/markets.test.ts`

Expected: PASS.

- [ ] **Step 5: Leave a comment in `tests/markets.test.ts` (above the open/close test) and commit only that comment**

```ts
// B10: This test was proven able to fail by temporarily setting London closeSeconds
// to 59400 (16:30); npm test -- tests/markets.test.ts failed, then the value was
// reverted to 59100 (16:25) and the test passed again.
```

```bash
git add tests/markets.test.ts
git commit -m "test: record that the London close assertion can fail"
```

**Done when:** the failure was observed, London is 16:25 again, and the comment is committed. Do not leave the broken value in the tree.

**Acceptance:** B10.

---

### Pass 2 gate (the quality gate)

On the build machine, `cd the project directory`, branch `feat/v1`. One command at a time.

1. `npm test`
   Expected: exit 0; includes dst, frozen, overlaps, geometry, markets tests. Covers B4, B6, B7, B8, B9, B10 (comment present).
2. `git grep closeSeconds src/session/markets.ts`
   Expected: London's value is `59100`, not `59400`.
3. pstack review of `git diff pass-1..HEAD`. Confirm Wellington is expected closed at the frozen instant; no double-rotation of arcs. If clean, `git tag pass-2`.

---


# Pass 3 — SVG clock face

### Task 11: Theme tokens

**Files:**
- Create: `src/render/theme.ts`
- Test: `tests/theme.test.ts`

**Interfaces:**
- Consumes: `ThemeName`
- Produces: `export interface ThemeTokens { pageBg: string; clockGround: string; bezel: string; grayDisc: string; hourMinuteHand: string; secondHand: string; openArc: string; closedArc: string; overlap: string; cityDot: string; pillBg: string; pillText: string; chromeText: string }` and `export function tokens(theme: ThemeName): ThemeTokens`

Values must match the Sky tokens in spec §5.7 and the addendum (light page `#FFFFFF`, dark page `#0B1220`; open `#7CC4F2` / `#93D2FA`; list colours `#0B5CAD` / `#475569` in light).

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import { tokens } from "../src/render/theme";

describe("theme tokens", () => {
  it("uses the Sky colours, including a dark page in dark theme and Sky open blue", () => {
    const l = tokens("light");
    const d = tokens("dark");
    expect(l.pageBg).toBe("#FFFFFF");
    expect(d.pageBg).toBe("#0B1220");
    expect(l.clockGround).toBe("#FFFFFF");
    expect(d.clockGround).toBe("#0B1220");
    expect(l.bezel).toBe("#1F3A5F");
    expect(d.bezel).toBe("#0F1E33");
    expect(l.grayDisc).toBe("#F0F0F0");
    expect(d.grayDisc).toBe("#101820");
    expect(l.hourMinuteHand).toBe("#1F3A5F");
    expect(d.hourMinuteHand).toBe("#909090");
    expect(l.secondHand).toBe("#0369A1");
    expect(d.secondHand).toBe("#E3E6EA");
    expect(l.openArc).toBe("#7CC4F2");
    expect(d.openArc).toBe("#7CC4F2");
    expect(l.closedArc).toBe("#E3E6EA");
    expect(d.overlap).toBe("#FDE68A");
    expect(d.overlap).toBe("#FCD34D");
    expect(l.cityDot).toBe("#18C8A0");
    expect(l.pillBg).toBe("#2A343F");
    expect(l.pillText).toBe("#EEEEEE");
    expect(l.chromeText).toBe("#494949");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/theme.test.ts`

Expected: FAIL, module not found.

- [ ] **Step 3: Write `src/render/theme.ts` with those exact hex values**

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/theme.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/render/theme.ts tests/theme.test.ts
git commit -m "feat: add light and dark clock colour tokens"
```

**Done when:** all §5.7 tokens are tested.

**Acceptance:** supports C4 (dark face / light page) and C5 colours.

---

### Task 12: Geometry constants, bezel, numerals, centre mark

**Files:**
- Create: `src/render/geometry.ts`, start `src/render/ClockFace.ts`
- Test: `tests/ui.test.ts` (bezel / title / centre mark cases; this file grows in later tasks)

**Interfaces:**
- Consumes: `tokens`, `ThemeName`
- Produces:
  - `export const FACE_SIZE = 607`
  - `export const CENTRE = 303`
  - `export const BEZEL_OUTER = 304`
  - `export const BEZEL_INNER = 268`
  - `export const DOT_RADIUS_FROM_CENTRE = 85`
  - `export function shouldFlipLabel(midDeg: number): boolean` — true when `90 <= positiveMod(midDeg, 360) < 270`
  - `export interface ClockFaceInput { instantMs: number; displayOffsetMinutes: number; theme: ThemeName; holidays: HolidayProvider; markets: readonly Market[] }`
  - `export function renderClockFace(input: ClockFaceInput): SVGSVGElement` — in this task, bezel, 24–23 numerals (24 at top), minute ring 60,05,…55, 24 radial ticks, hub cap, centre text “World Market Clock”. Hands and arcs come in Tasks 13–15; the function should already accept the full input so later tasks only fill more groups.

- [ ] **Step 1: Write the failing tests** (create `tests/ui.test.ts`)

```ts
import { describe, expect, it } from "vitest";
import { renderClockFace } from "../src/render/ClockFace";
import { shouldFlipLabel } from "../src/render/geometry";
import { defaultHolidays } from "../src/session/holidayProvider";
import { MARKETS } from "../src/session/markets";
import { FROZEN_UTC_MS, FROZEN_DISPLAY_OFFSET_MINUTES } from "./helpers";

function face(theme: "light" | "dark" = "light") {
  return renderClockFace({
    instantMs: FROZEN_UTC_MS,
    displayOffsetMinutes: FROZEN_DISPLAY_OFFSET_MINUTES,
    theme,
    holidays: defaultHolidays,
    markets: MARKETS,
  });
}

describe("clock bezel and centre mark", () => {
  it("is a 607 viewBox SVG with 24 at the top and World Market Clock in the centre", () => {
    const svg = face();
    expect(svg.getAttribute("viewBox")).toBe("0 0 607 607");
    const labels = [...svg.querySelectorAll("[data-hour-num]")].map((n) => n.textContent);
    expect(labels[0]).toBe("24");
    expect(labels).toContain("01");
    expect(labels).toContain("12");
    expect(labels).toContain("18");
    expect(svg.querySelector("[data-centre-mark]")?.textContent?.replace(/\s+/g, " ").trim()).toBe("World Market Clock");
    expect(svg.querySelector("[data-centre-mark]")?.textContent).not.toMatch(/©/);
  });

  it("flips labels in the lower half of the dial", () => {
    expect(shouldFlipLabel(0)).toBe(false);
    expect(shouldFlipLabel(89)).toBe(false);
    expect(shouldFlipLabel(90)).toBe(true);
    expect(shouldFlipLabel(180)).toBe(true);
    expect(shouldFlipLabel(269)).toBe(true);
    expect(shouldFlipLabel(270)).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/ui.test.ts`

Expected: FAIL, module not found.

- [ ] **Step 3: Implement geometry + a partial `renderClockFace`**

Draw with the SVG namespace `http://www.w3.org/2000/svg`. Hour numerals: 24 at −90° from the standard math angle, or position with `rotate((i / 24) * 360)` with 24 at the top. Use `data-hour-num` and `data-centre-mark` attributes for tests. Centre mark may wrap onto 2–3 tspans but the concatenated text must be `World Market Clock`. No domain, no copyright line.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/ui.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/render/geometry.ts src/render/ClockFace.ts tests/ui.test.ts
git commit -m "feat: draw 24-hour bezel and World Market Clock centre mark"
```

**Done when:** A2 (centre text) and C1 (24 at the top) are started.

**Acceptance:** A2, C1 (bezel/numerals).

---

### Task 13: Hands and time-pill formatter

**Files:**
- Modify: `src/render/ClockFace.ts`
- Create: time-pill helper in `src/session/offsets.ts` (also add `OFFSET_TOKENS` here if not already)
- Test: `tests/geometry.test.ts` (pill string), `tests/ui.test.ts` (hand transforms)

**Interfaces:**
- Consumes: `handAngles`, `displayParts`
- Produces:
  - `export const OFFSET_TOKENS: readonly string[]` — exactly: `-12,-11,-10,-9:30,-9,-8,-7,-6,-5,-4,-3:30,-3,-2,-1,+0,+1,+2,+3,+3:30,+4,+4:30,+5,+5:30,+5:45,+6,+6:30,+7,+8,+8:30,+8:45,+9,+9:30,+10,+10:30,+11,+12,+12:45,+13,+14`
  - `export function parseOffsetToken(token: string): number` — minutes, e.g. `"+5:30"` → 330, `"-3:30"` → −210, `"+0"` → 0
  - `export function formatOffsetToken(minutes: number): string`
  - `export function formatTimePill(displayOffsetMinutes: number, instantMs: number): string` — e.g. `UTC+7:00 10:55:04`
  - Hands as SVG groups with `data-hand="hour|minute|second"` and `transform="rotate(deg 303 303)"` using `handAngles`

- [ ] **Step 1: Write the failing tests**

Add to `tests/geometry.test.ts`:

```ts
import { formatTimePill, OFFSET_TOKENS, parseOffsetToken } from "../src/session/offsets";

it("formats the frozen pill as UTC+7:00 10:55:04 and lists every offset token", () => {
  expect(formatTimePill(7 * 60, FROZEN_UTC_MS)).toBe("UTC+7:00 10:55:04");
  expect(OFFSET_TOKENS).toContain("+5:45");
  expect(OFFSET_TOKENS).toContain("-9:30");
  expect(OFFSET_TOKENS).toHaveLength(39);
  expect(parseOffsetToken("+5:30")).toBe(330);
  expect(parseOffsetToken("-3:30")).toBe(-210);
});
```

Count the tokens: −12…+14 including the :30/:45 values in spec §6.1. The list in the interfaces block above has 39 entries if counted carefully — **count them in the test from the array you type**, and assert `OFFSET_TOKENS.join(",")` equals this exact string:

`-12,-11,-10,-9:30,-9,-8,-7,-6,-5,-4,-3:30,-3,-2,-1,+0,+1,+2,+3,+3:30,+4,+4:30,+5,+5:30,+5:45,+6,+6:30,+7,+8,+8:30,+8:45,+9,+9:30,+10,+10:30,+11,+12,+12:45,+13,+14`

Use `toBe` against that string rather than a brittle length if the length guess is off.

Add to `tests/ui.test.ts`:

```ts
it("rotates hands to the UTC+7 10:55:04 angles", () => {
  const svg = face();
  const hour = svg.querySelector('[data-hand="hour"]')?.getAttribute("transform") ?? "";
  const minute = svg.querySelector('[data-hand="minute"]')?.getAttribute("transform") ?? "";
  const second = svg.querySelector('[data-hand="second"]')?.getAttribute("transform") ?? "";
  const expectedHour = 360 * (10 + 55 / 60 + 4 / 3600) / 24;
  const expectedMinute = 360 * (55 + 4 / 60) / 60;
  const expectedSecond = 360 * 4 / 60;
  const read = (t: string) => Number(/rotate\(([-\d.]+)/.exec(t)?.[1]);
  expect(read(hour)).toBeCloseTo(expectedHour, 1);
  expect(read(minute)).toBeCloseTo(expectedMinute, 1);
  expect(read(second)).toBeCloseTo(expectedSecond, 1);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/geometry.test.ts tests/ui.test.ts`

Expected: FAIL on missing formatter or missing hand nodes.

- [ ] **Step 3: Implement `offsets.ts` and draw three hands + hub cap**

Hour/minute use `tokens(theme).hourMinuteHand`; second uses `secondHand`. `formatTimePill` always shows offset minutes as `:00`, `:30`, or `:45`, and 24-hour `HH:MM:SS`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/geometry.test.ts tests/ui.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/session/offsets.ts src/render/ClockFace.ts tests/geometry.test.ts tests/ui.test.ts
git commit -m "feat: add clock hands and timezone time-pill formatter"
```

**Done when:** C1 hands are in the SVG; pill format is locked.

**Acceptance:** C1 (hands), C6 (token list started).

---

### Task 14: Session arcs and upright labels

**Files:**
- Modify: `src/render/ClockFace.ts`
- Test: `tests/ui.test.ts`

**Interfaces:**
- Consumes: `arcStartDeg`, `arcSweepDeg`, `shouldFlipLabel`, `isOpen`, `tokens`
- Produces: 18 SVG paths (or `path`/`g`) with `data-market="{id}"`, `data-open="true|false"`, stroke/fill `#7CC4F2` when open and `#E3E6EA` when closed; a `text`/`textPath` label with the `arcLabel`. Flip with `shouldFlipLabel(startDeg + sweep/2)`.

- [ ] **Step 1: Write the failing tests**

```ts
it("draws 18 arcs, sky blue when open and gray when closed, with the catalogue labels, Wellington closed at the frozen instant", () => {
  const svg = face();
  const arcs = svg.querySelectorAll("[data-market]");
  expect(arcs).toHaveLength(18);
  const wel = svg.querySelector('[data-market="wellington"]');
  const tok = (id: string) => svg.querySelector(`[data-market="${id}"]`);
  expect(wel?.getAttribute("data-open")).toBe("false");
  expect(getComputedOrAttrColor(wel)).toMatch(/#E3E6EA/i);
  expect(tok("tokyo")?.getAttribute("data-open")).toBe("true");
  expect(getComputedOrAttrColor(tok("tokyo"))).toMatch(/#7CC4F2/i);
  expect(tok("london")?.textContent).toContain("LSE - LONDON");
});

function getComputedOrAttrColor(el: Element | null): string {
  if (!el) return "";
  return el.getAttribute("stroke") || el.getAttribute("fill") || "";
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/ui.test.ts`

Expected: FAIL, no `data-market` nodes yet.

- [ ] **Step 3: Draw arcs in place (no extra group rotation)**

Use `arcStartDeg` / `arcSweepDeg` for each market. Arc width ≈ 15 px (ring `outer - inner` from the catalogue). Labels use a free sans (IBM Plex Sans or system). The renderer calls `isOpen` only to choose colour — the boolean is computed in session math and passed in, or the renderer may call `isOpen` as a pure function; it must not invent different hours.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/ui.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/render/ClockFace.ts tests/ui.test.ts
git commit -m "feat: draw 18 session arcs with open and closed colours"
```

**Done when:** C2 is green at unit level; Wellington is gray at the frozen instant.

**Acceptance:** C2, B6 (visual colour).

---

### Task 15: Overlap wedges and city dots

**Files:**
- Modify: `src/render/ClockFace.ts`
- Test: `tests/ui.test.ts`

**Interfaces:**
- Consumes: `activeOverlapZones`, `DOT_RADIUS_FROM_CENTRE`, `tokens().overlap`, `tokens().cityDot`
- Produces: wedge paths with `data-overlap-zone="1|2|3|4|5"` drawn under the arcs; dots with `data-city-dot="{id}"` for the nine dotted cities, at 85 px from centre, at the display-zone angle of that city's local midnight.

Local midnight angle: `positiveMod(0 + displayOffsetMinutes * 60 - marketUtcOffsetMinutes * 60, 86400) / 86400 * 360` (i.e. the display-zone angle of 00:00 local).

- [ ] **Step 1: Write the failing tests**

```ts
it("has no overlap wedge at 03:55 UTC and shows zone 3 at 14:00 UTC", () => {
  const frozen = face();
  expect(frozen.querySelectorAll("[data-overlap-zone]")).toHaveLength(0);
  const afternoon = renderClockFace({
    instantMs: utcMs("2026-06-10T14:00:00Z"),
    displayOffsetMinutes: FROZEN_DISPLAY_OFFSET_MINUTES,
    theme: "light",
    holidays: defaultHolidays,
    markets: MARKETS,
  });
  expect(afternoon.querySelector('[data-overlap-zone="3"]')).not.toBeNull();
});

it("places teal dots for the nine meridian cities", () => {
  const svg = face();
  const ids = [...svg.querySelectorAll("[data-city-dot]")].map((e) => e.getAttribute("data-city-dot"));
  expect(ids.sort()).toEqual(
    ["hongkong", "london", "newyork", "riyadh", "shanghai", "singapore", "sydney", "tokyo", "wellington"].sort()
  );
});
```

Import `utcMs` in `tests/ui.test.ts`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/ui.test.ts`

Expected: FAIL, missing wedge/dot attributes.

- [ ] **Step 3: Draw wedges under arcs and nine dots**

Wedge colour `#FDE68A` light / `#FCD34D` dark. Dots `#18C8A0`. Do not copy reference guide-line bitmaps.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/ui.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/render/ClockFace.ts tests/ui.test.ts
git commit -m "feat: draw overlap wedges and city meridian dots"
```

**Done when:** C10 is green at unit level.

**Acceptance:** C10.

---

### Task 16: Mount the face, time pill, and one-second tick

**Files:**
- Create: a small `src/ui/clockMount.ts` (or put mount helpers in `src/app.ts` started here)
- Modify: `src/main.ts`, `src/styles.css`
- Test: `tests/ui.test.ts` (pill in the DOM, tick uses ClockPort)

**Interfaces:**
- Consumes: `ClockPort`, `renderClockFace`, `formatTimePill`, `tokens`
- Produces:
  - `export function mountClock(root: HTMLElement, opts: { clock: ClockPort; displayOffsetMinutes: number; theme: ThemeName; holidays: HolidayProvider }): { stop(): void }`
  - Each tick reads `clock.now()` once, re-renders the SVG (or updates transforms), and sets the pill text. Schedule the next tick at the next second boundary (`1000 - (now % 1000)`). `stop()` clears the timeout.

- [ ] **Step 1: Write the failing test**

```ts
import { fixedClock } from "../src/clockPort";
import { mountClock } from "../src/ui/clockMount";
import { defaultHolidays } from "../src/session/holidayProvider";

it("mounts a face and a UTC+7:00 10:55:04 pill from the injected clock", () => {
  const root = document.createElement("div");
  document.body.appendChild(root);
  const { stop } = mountClock(root, {
    clock: fixedClock(FROZEN_UTC_MS),
    displayOffsetMinutes: FROZEN_DISPLAY_OFFSET_MINUTES,
    theme: "light",
    holidays: defaultHolidays,
  });
  expect(root.querySelector("svg")?.getAttribute("viewBox")).toBe("0 0 607 607");
  expect(root.querySelector("[data-time-pill]")?.textContent).toBe("UTC+7:00 10:55:04");
  stop();
  root.remove();
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/ui.test.ts`

Expected: FAIL, `mountClock` not found.

- [ ] **Step 3: Implement `mountClock` and a minimal `#app` structure** (title + face + pill). Do not add settings or the market list yet. Use `tokens("light").pillBg` / `pillText` on the pill. CSS: face max-width ~570 px (spec §5.8 can be finished in Task 21).

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/ui.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/ui/clockMount.ts src/main.ts src/styles.css tests/ui.test.ts src/app.ts
git commit -m "feat: mount clock face with injectable tick and time pill"
```

**Done when:** the face lives in the page and ticks from `ClockPort`.

**Acceptance:** C1 (updates at least once per second — the scheduler is in place; a unit test may assert `stop()` clears the timer).

---

### Pass 3 gate (the quality gate)

On the build machine, `cd the project directory`, branch `feat/v1`. One command at a time.

1. `npm test`
   Expected: exit 0, including `tests/ui.test.ts` and `tests/theme.test.ts`. Covers A2, C1, C2, C10 at unit level.
2. Confirm Wellington `data-open="false"` in the frozen UI test (already in `npm test`).
3. pstack review of `git diff pass-2..HEAD`: SVG only (no copied bitmaps), centre text is World Market Clock, no forbidden names, no double rotation. If clean, `git tag pass-3`.

---


# Pass 4 — Settings, list, mini clocks, layout

### Task 17: Persistence and storage errors

**Files:**
- Create: `src/ui/persistence.ts`
- Test: `tests/persistence.test.ts`

**Interfaces:**
- Consumes: `Settings`, `ThemeName`, `MarketId`, `OFFSET_TOKENS`, `parseOffsetToken`, `formatOffsetToken`
- Produces:
  - `export const STORAGE_KEYS = { theme: "wmc.theme", utcOffset: "wmc.utcOffset", miniClocks: "wmc.miniClocks" } as const`
  - `export interface StorageAdapter { load(): Partial<Settings> | null; save(s: Settings): void }`
  - `export function memoryStore(): StorageAdapter`
  - `export function localStorageAdapter(): StorageAdapter`
  - `export function defaultSettings(browserOffsetMinutes: number): Settings` — theme `light`, `miniClocks: []`, utcOffset = `formatOffsetToken` of the nearest listed token to `browserOffsetMinutes`
  - `export function loadSettings(adapter: StorageAdapter, browserOffsetMinutes: number): Settings` — fill defaults; drop malformed keys; unknown mini-clock ids ignored
  - `export function saveSettings(adapter: StorageAdapter, s: Settings): void` — catch adapter errors, do not throw, do not loop

- [ ] **Step 1: Write the failing tests**

`tests/persistence.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import {
  defaultSettings,
  loadSettings,
  memoryStore,
  saveSettings,
  STORAGE_KEYS,
} from "../src/ui/persistence";
import { OFFSET_TOKENS } from "../src/session/offsets";
import type { Settings, StorageAdapter } from "../src/ui/persistence";

describe("settings persistence", () => {
  it("defaults to light theme, no mini clocks, and the nearest listed offset", () => {
    const s = defaultSettings(7 * 60);
    expect(s.theme).toBe("light");
    expect(s.miniClocks).toEqual([]);
    expect(s.utcOffset).toBe("+7");
    expect(OFFSET_TOKENS).toContain(s.utcOffset);
    expect(defaultSettings(5 * 60 + 20).utcOffset).toBe("+5:30");
  });

  it("round-trips theme, offset, and mini-clock ids through the memory adapter", () => {
    const store = memoryStore();
    const value: Settings = { theme: "dark", utcOffset: "+0", miniClocks: ["london", "tokyo"] };
    saveSettings(store, value);
    expect(loadSettings(store, 7 * 60)).toEqual(value);
  });

  it("ignores malformed values and unknown market ids, and does not throw when save fails", () => {
    const store: StorageAdapter = {
      load: () => ({ theme: "neon", utcOffset: "Mars", miniClocks: ["london", "atlantis"] }) as Partial<Settings>,
      save: () => {
        throw new Error("quota");
      },
    };
    const loaded = loadSettings(store, 7 * 60);
    expect(loaded.theme).toBe("light");
    expect(loaded.utcOffset).toBe("+7");
    expect(loaded.miniClocks).toEqual(["london"]);
    expect(() => saveSettings(store, loaded)).not.toThrow();
  });
});
```

If `Settings` / `StorageAdapter` are exported from `persistence.ts` (not only `types.ts`), keep a single source: import `Settings` from `../src/session/types` and `StorageAdapter` from `persistence.ts`. Fix the test imports accordingly (do not import `Settings` from persistence if it is not re-exported). Re-export `StorageAdapter` and `Settings` from `persistence.ts` to keep the test as written.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/persistence.test.ts`

Expected: FAIL, module not found.

- [ ] **Step 3: Implement `persistence.ts`**

`localStorageAdapter` wraps `window.localStorage` with `STORAGE_KEYS`. If `localStorage` is missing or throws on `getItem`/`setItem`, `load` returns `null` and `save` swallows the error (the app then uses `memoryStore` for the session — Task 18 wires that fallback).

Nearest token: parse each `OFFSET_TOKENS` value and pick the minimum absolute difference from `browserOffsetMinutes`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/persistence.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/ui/persistence.ts tests/persistence.test.ts
git commit -m "feat: persist theme, timezone, and mini clocks with safe fallbacks"
```

**Done when:** C7 (load/save) and §7 storage errors are tested.

**Acceptance:** C7 (adapter), §7.

---

### Task 18: Settings panel (timezone, theme, mini-clock checkboxes)

**Files:**
- Create: `src/ui/Settings.ts`
- Modify: `src/app.ts` / `src/ui/clockMount.ts` as needed to apply settings
- Test: `tests/ui.test.ts`

**Interfaces:**
- Consumes: `OFFSET_TOKENS`, `loadSettings`, `saveSettings`, `StorageAdapter`, `mountClock` / `renderClockFace`
- Produces: `export function mountSettings(root: HTMLElement, opts: { settings: Settings; store: StorageAdapter; onChange(next: Settings): void }): void`  
  Renders a gear button that toggles a panel containing: a `<select data-timezone-picker>` of every `OFFSET_TOKENS` entry labelled `UTC-12`, `UTC-9:30`, `UTC+0`, `UTC+5:45`, etc.; two theme controls `data-theme="light|dark"`; 18 checkboxes `data-mini-clock="{id}"`.

- [ ] **Step 1: Write the failing tests**

```ts
import { mountSettings } from "../src/ui/Settings";
import { memoryStore, saveSettings } from "../src/ui/persistence";
import { OFFSET_TOKENS } from "../src/session/offsets";

it("lists every offset token and persists timezone and theme changes", () => {
  const root = document.createElement("div");
  const store = memoryStore();
  let current = defaultSettings(7 * 60);
  mountSettings(root, {
    settings: current,
    store,
    onChange: (next) => {
      current = next;
    },
  });
  const select = root.querySelector("select[data-timezone-picker]") as HTMLSelectElement;
  expect([...select.options].map((o) => o.value)).toEqual([...OFFSET_TOKENS]);
  select.value = "+0";
  select.dispatchEvent(new Event("change"));
  expect(current.utcOffset).toBe("+0");
  (root.querySelector('[data-theme="dark"]') as HTMLElement).click();
  expect(current.theme).toBe("dark");
  const loaded = loadSettings(store, 7 * 60);
  expect(loaded.utcOffset).toBe("+0");
  expect(loaded.theme).toBe("dark");
});
```

Import `defaultSettings` and `loadSettings`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/ui.test.ts`

Expected: FAIL, `mountSettings` not found.

- [ ] **Step 3: Implement the panel and wire `onChange` to `saveSettings` plus the callback**

Changing timezone must change the pill and arc/hand angles on the next render (the app's `onChange` will remount or update `mountClock` in Task 21; in this task, `onChange` is enough for the test).

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/ui.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/ui/Settings.ts tests/ui.test.ts src/app.ts
git commit -m "feat: add timezone and theme settings panel"
```

**Done when:** C6 picker exists and C7 persistence is triggered from the UI.

**Acceptance:** C6, C7 (theme and timezone).

---

### Task 19: Market list (no countdown)

**Files:**
- Create: `src/ui/MarketList.ts`
- Test: `tests/ui.test.ts`

**Interfaces:**
- Consumes: `MARKETS`, `isOpen`, `HolidayProvider`
- Produces: `export function mountMarketList(root: HTMLElement, opts: { instantMs: number; holidays: HolidayProvider; initiallyVisible?: boolean }): { setInstant(ms: number): void }`  
  A “show markets” control toggles visibility. The list has 18 items `data-market-row="{id}"` with colour `#0B5CAD` when open and `#475569` when closed (inline style or CSS classes with those exact hex values). No remaining-time text.

- [ ] **Step 1: Write the failing tests**

```ts
import { mountMarketList } from "../src/ui/MarketList";

it("colours the frozen list sky blue when open and gray when closed, and has no countdown text", () => {
  const root = document.createElement("div");
  document.body.appendChild(root);
  mountMarketList(root, { instantMs: FROZEN_UTC_MS, holidays: defaultHolidays, initiallyVisible: true });
  const tokyo = root.querySelector('[data-market-row="tokyo"]') as HTMLElement;
  const wel = root.querySelector('[data-market-row="wellington"]') as HTMLElement;
  expect(tokyo.style.color || getComputedStyle(tokyo).color).toMatch(/#0B5CAD|rgb\(255,\s*136,\s*0\)/i);
  expect(wel.style.color || getComputedStyle(wel).color).toMatch(/#475569|rgb\(117,\s*117,\s*117\)/i);
  expect(root.textContent).not.toMatch(/closes in|opens in|\bin \d+h\b/i);
  expect(root.querySelectorAll("[data-market-row]")).toHaveLength(18);
  root.remove();
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/ui.test.ts`

Expected: FAIL, `mountMarketList` not found.

- [ ] **Step 3: Implement the list** (display-only; no links to other product pages)

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/ui.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/ui/MarketList.ts tests/ui.test.ts
git commit -m "feat: add open and closed market list without countdowns"
```

**Done when:** C5 and C11 are green.

**Acceptance:** C5, C11.

---

### Task 20: Mini clocks

**Files:**
- Create: `src/render/MiniClock.ts`
- Modify: `src/ui/Settings.ts` (checkboxes already there) and a `src/ui/miniClockMount.ts` if useful
- Test: `tests/ui.test.ts`

**Interfaces:**
- Consumes: `Market`, `isOpen`, `handAngles` (but hands use **the market's IANA local time**, not the display offset), `arcSweepDeg`
- Produces: `export function renderMiniClock(opts: { market: Market; instantMs: number; theme: ThemeName; holidays: HolidayProvider }): SVGSVGElement`  
  Logical size 199×220, face ~190, centre near (95, 95). One session arc, local hands, digital `HH:MM:SS`, city name under the face in `#2A343F` ~11 pt.  
  `export function mountMiniClocks(root: HTMLElement, opts: { ids: MarketId[]; instantMs: number; theme: ThemeName; holidays: HolidayProvider }): void` — renders one mini clock per id; empty ids clears the root.

Local hand angles: `handAngles(instantMs, marketUtcOffsetMinutes(market, instantMs))`.

- [ ] **Step 1: Write the failing tests**

```ts
import { mountMiniClocks } from "../src/ui/miniClockMount";

it("renders London and Tokyo mini clocks in local time and removes them when deselected", () => {
  const root = document.createElement("div");
  mountMiniClocks(root, {
    ids: ["london", "tokyo"],
    instantMs: FROZEN_UTC_MS,
    theme: "light",
    holidays: defaultHolidays,
  });
  expect(root.querySelectorAll("[data-mini-clock]")).toHaveLength(2);
  expect(root.querySelector('[data-mini-clock="tokyo"]')?.textContent).toMatch(/TOKYO/i);
  // 03:55:04 UTC on 27 Nov 2026 is 12:55:04 in Tokyo (UTC+9)
  expect(root.querySelector('[data-mini-clock="tokyo"]')?.textContent).toMatch(/12:55:04/);
  mountMiniClocks(root, { ids: [], instantMs: FROZEN_UTC_MS, theme: "light", holidays: defaultHolidays });
  expect(root.querySelectorAll("[data-mini-clock]")).toHaveLength(0);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/ui.test.ts`

Expected: FAIL, module not found.

- [ ] **Step 3: Implement `renderMiniClock` and `mountMiniClocks`**

Selecting/deselecting in settings updates `settings.miniClocks` and calls `saveSettings` (wire the checkbox `onChange` to include this). The persistence test already covers saving ids; add a UI test that ticking the Tokyo checkbox updates the mini-clock row if that is easy in the same mount as settings — otherwise Task 21 composes them. This task must at least implement render/mount and the test above.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/ui.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/render/MiniClock.ts src/ui/miniClockMount.ts src/ui/Settings.ts tests/ui.test.ts
git commit -m "feat: add per-market mini clocks in local time"
```

**Done when:** C8 render/remove works; selection persistence is already in Task 17.

**Acceptance:** C8.

---

### Task 21: App layout, How it works, responsive CSS

**Files:**
- Modify: `src/app.ts`, `src/main.ts`, `src/styles.css`, `index.html`
- Create: `src/ui/HowItWorks.ts`
- Test: `tests/ui.test.ts` (layout classes / 390 px), maybe a CSS snapshot of media queries

**Interfaces:**
- Consumes: all mount functions, `systemNow` as the default clock, `localStorageAdapter` with `memoryStore` fallback
- Produces: a single-page layout: title “World Market Clock”; settings gear; main face; time pill; “show markets”; “How it works”; mini clocks row. No hamburger, no right-hand widgets, no donate/news/charts.

How it works text (use this, or a close paraphrase — do not copy text from the reference site):

> World Market Clock shows 18 major cash-equity sessions on one 24-hour dial. 24 sits at the top. Blue arcs are markets that are open right now; light gray (or slate in dark mode) arcs are closed because of the weekend, a holiday, or being outside regular hours. The yellow wedges mark high-activity overlap hours (those windows are defined in UTC). Use the timezone selector next to the time pill (or in the gear menu) to pick a city or UTC offset, and use the gear for a light or dark clock and small clocks for individual markets. Each market uses its own local time zone, including daylight saving. Holiday coverage is 2026 only.

CSS (spec §5.8), clock column:

```css
.clock-face { width: 570px; max-width: 100%; height: auto; }
.clock-face svg { width: 100%; height: auto; display: block; }
@media (max-width: 1069px) { .clock-face { width: 65%; } }
@media (max-width: 760px) { .clock-face { width: 80%; } }
@media (max-width: 675px) { .clock-face { width: 90%; } }
@media (max-width: 538px) { .clock-face { width: 100%; box-sizing: border-box; padding: 0 8px; } }
```

At 390 px the face must not overflow the viewport (`overflow-x: hidden` on `body` is acceptable as a backstop, but the face itself should shrink).

`main.ts` boots `loadSettings(localStorageAdapter() or memory fallback, -new Date().getTimezoneOffset())`, then `mountApp`.

- [ ] **Step 1: Write the failing tests**

```ts
import { mountApp } from "../src/app";
import { fixedClock } from "../src/clockPort";
import { memoryStore } from "../src/ui/persistence";

it("composes title, face, pill, show markets, how it works, and no countdown", () => {
  const root = document.createElement("div");
  document.body.appendChild(root);
  const { stop } = mountApp(root, { clock: fixedClock(FROZEN_UTC_MS), store: memoryStore() });
  expect(root.querySelector("h1")?.textContent).toBe("World Market Clock");
  expect(root.querySelector("svg")).not.toBeNull();
  expect(root.querySelector("[data-time-pill]")?.textContent).toBe("UTC+7:00 10:55:04");
  expect(root.textContent).toMatch(/show markets/i);
  expect(root.textContent).toMatch(/how it works/i);
  expect(root.textContent).not.toMatch(/closes in|opens in|\bin \d+h\b/i);
  expect(root.querySelector("[data-hamburger]")).toBeNull();
  stop();
  root.remove();
});
```

The default browser offset in happy-dom may not be +7. `mountApp` must accept an optional `displayOffsetMinutes` override for tests; when the frozen clock is injected in this test, also pass `displayOffsetMinutes: 7 * 60` (or pre-save `utcOffset: "+7"` on the memory store) so the pill is `UTC+7:00 10:55:04`.

Also assert `src/styles.css` contains the four max-width breakpoints above (`readFileSync` in the test is fine).

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/ui.test.ts`

Expected: FAIL until `mountApp` exists.

- [ ] **Step 3: Implement `mountApp` and the CSS.** Wire settings `onChange` to re-render face, pill, list, and mini clocks, then `saveSettings`. If `localStorage` throws at boot, use `memoryStore()` and do not crash.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test`

Expected: PASS (full unit suite).

- [ ] **Step 5: Commit**

```bash
git add src/app.ts src/main.ts src/styles.css src/ui/HowItWorks.ts tests/ui.test.ts index.html
git commit -m "feat: compose the World Market Clock page layout"
```

**Done when:** the v1 page exists; C9 CSS is in place (screenshot check is Task 22).

**Acceptance:** C9 (CSS), C11, A2 (page title + h1), §7 boot fallback.

---

### Pass 4 gate (the quality gate)

On the build machine, `cd the project directory`, branch `feat/v1`. One command at a time.

1. `npm test`
   Expected: exit 0. Covers C5, C6, C7, C8, C11, persistence errors, layout composition.
2. `rg -n "closes in|opens in" src tests || true`
   Expected: no product-UI countdown strings (test assertions that mention those phrases in a "must not match" regex are allowed).
3. pstack review of `git diff pass-3..HEAD`: no hamburger, no charts/news, How it works is original wording, storage keys are `wmc.*`. If clean, `git tag pass-4`.

---


# Pass 5 — Visual check, branding, docs, Pages config

### Task 22: Frozen-time visual comparison (C3, C4, C9)

**Files:**
- Create: `tests/visual.spec.ts`, `playwright.config.ts` only if needed; extend `vite.config.ts` or a separate npm script
- Modify: `package.json` (add a `test:visual` script); `.gitignore` already has `fixtures/ref/`
- Test: `tests/visual.spec.ts`

**Interfaces:**
- Consumes: `mountApp`, `fixedClock`, `FROZEN_UTC_MS`
- Produces: no production API. Visual tests skip when fixtures are missing.

Install Playwright **only when you are ready to run this task**, as its own npm install (one heavy job; close `npm run dev` first):

```bash
cd the project directory
npm install -D @playwright/test
npx playwright install chromium
```

If disk or memory is tight, stop and say so; unit tests already cover colours and angles. Do not install Firefox/WebKit.

Copy the three required PNGs into `the project directory/fixtures/ref/` as described in “Reference assets for the build machine”. Do not `git add` them.

- [ ] **Step 1: Write the visual spec (it must skip cleanly without fixtures)**

`tests/visual.spec.ts`:

```ts
import { test, expect } from "@playwright/test";
import { access } from "node:fs/promises";
import path from "node:path";

const REF = process.env.WMC_REF_DIR || path.join(process.cwd(), "fixtures/ref");

async function has(name: string): Promise<boolean> {
  try {
    await access(path.join(REF, name));
    return true;
  } catch {
    return false;
  }
}

test("light and dark faces at the frozen instant, and 390px layout", async ({ page }) => {
  const light = await has("clock_light_utc7.png");
  const dark = await has("clock_dark_utc7.png");
  const mobile = await has("clock_mobile_utc7.png");
  if (!light || !dark || !mobile) {
    test.info().annotations.push({ type: "skip-reason", description: "visual check skipped: fixtures not present" });
    console.log("visual check skipped: fixtures not present");
    test.skip();
    return;
  }
  // The dev server is started by Playwright webServer, or use vite preview.
  // Freeze time by reading a test hook: window.__WMC_SET_NOW__(ms) that mountApp exposes only when window is present.
  await page.addInitScript(() => {
    (window as unknown as { __WMC_FIXED_NOW?: number }).__WMC_FIXED_NOW = Date.parse("2026-11-27T03:55:04Z");
  });
  await page.goto("/?offset=%2B7&theme=light");
  const face = page.locator(".clock-face, [data-main-clock]");
  await expect(face).toBeVisible();
  const shot = await face.screenshot();
  // Mask is applied by cropping or by hiding [data-centre-mark] before shot:
  await page.locator("[data-centre-mark]").evaluate((el) => {
    (el as HTMLElement).style.opacity = "0";
  });
  const masked = await face.screenshot();
  // Compare hand angles from data attributes already tested in unit tests.
  // Colour check: Wellington must be closed (gray), Tokyo open (sky blue).
  const welOpen = await page.locator('[data-market="wellington"]').getAttribute("data-open");
  const tokOpen = await page.locator('[data-market="tokyo"]').getAttribute("data-open");
  expect(welOpen).toBe("false");
  expect(tokOpen).toBe("true");
  expect(masked.byteLength).toBeGreaterThan(1000);
  // Optional pixel match against fixtures is advisory (not identity):
  // attach the fixture and the shot to the report for the quality gate.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(face).toBeVisible();
  const box = await face.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(-1);
  expect(box!.x + box!.width).toBeLessThanOrEqual(390 + 1);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.click('[data-theme="dark"]');
  const welOpenDark = await page.locator('[data-market="wellington"]').getAttribute("data-open");
  expect(welOpenDark).toBe("false");
});
```

Expose a boot hook in `main.ts` / `mountApp`: if `window.__WMC_FIXED_NOW` is a number, use `fixedClock` that value; if the query string has `offset` and `theme`, apply those settings for the test (they must not be required for normal users).

Add an npm script `"test:visual": "playwright test"` and a small `playwright.config.ts` that runs `vite preview --port 4173` as `webServer` and uses `baseURL: "http://127.0.0.1:4173"`. Honour `BASE_PATH` (for preview with default `/`, this is fine).

Keep `tests/**/*.test.ts` as the Vitest include so Playwright specs are **not** run by `npm test`. That way D1 (`npm test`) stays deterministic and does not boot a browser.

- [ ] **Step 2: Run Vitest to confirm `npm test` still ignores the Playwright file**

Run: `npm test`

Expected: exit 0, Playwright file not executed.

- [ ] **Step 3: Run the visual test**

Run: `npx playwright test`

Expected: if fixtures are missing, the test is skipped and the log contains `visual check skipped: fixtures not present`, exit 0. If fixtures are present, the test PASSES with Wellington `data-open=false`, Tokyo open, face visible at 390 px without clipping, and a dark-theme open/closed check.

Hand angle error ≤ 1° is already asserted in unit tests (B8 / UI hand test). Do not fail the visual test on centre-name differences.

- [ ] **Step 4: If it fails with fixtures present, fix layout or colours, then re-run `npx playwright test` only (do not also run a full build at the same time)**

- [ ] **Step 5: Commit** (no fixture PNGs)

```bash
git add tests/visual.spec.ts playwright.config.ts package.json package-lock.json src/main.ts src/app.ts
git commit -m "test: add optional frozen-time visual comparison"
```

**Done when:** `npm test` is green without Playwright; `npx playwright test` skips or passes as specified.

**Acceptance:** C3, C4, C9 (when fixtures present); D1 skip behaviour.

---

### Task 23: Branding check, README, GitHub Pages workflow

**Files:**
- Modify: `scripts/check-branding.mjs`, `README.md`, `package.json`
- Create: `.github/workflows/pages.yml`
- Test: `tests/branding.test.ts` and `npm run check:branding`

**Interfaces:**
- Consumes: none
- Produces: a Pages workflow that builds with `BASE_PATH=/world-market-clock/` and deploys with official free actions. **Does not** create the GitHub repo or enable Pages in the GitHub UI.

- [ ] **Step 1: Write the failing branding test**

`tests/branding.test.ts` can spawn the same script, or re-read tracked files. Simpler: the script is the check, and a Vitest test runs it:

```ts
import { describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";

describe("branding", () => {
  it("finds no forbidden reference names in the git tree", () => {
    const r = spawnSync("node", ["scripts/check-branding.mjs"], { encoding: "utf8" });
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.stdout).toMatch(/branding check ok/);
  });
});
```

- [ ] **Step 2: Run test to verify it fails if a leak exists; otherwise it may already pass**

Run: `npm test -- tests/branding.test.ts`

Expected: PASS if the tree is clean; FAIL if a leak was introduced — then remove the leak, do not weaken the pattern.

- [ ] **Step 3: Write the full README and the Pages workflow**

README must include all of the following, with **no** reference product name or domain:

- Product name: World Market Clock
- Path: `the project directory`
- No paid services, domains, fonts, or APIs
- Holiday coverage: **2026 only**. In other years, markets follow weekends and session hours until that year is added to `src/session/holidays.json`
- How to install: `cd the project directory && npm install`
- How to test: `npm test` (and `npx playwright test` for visuals if `fixtures/ref/` is present)
- How to run: `npm run dev` or `npm run build && npm run preview`
- How to change holidays: edit `src/session/holidays.json` (year-keyed ISO dates per market id); no session-math code change is required to add 2027
- How to publish to GitHub Pages (do not do this until the project owner says go):
  1. the project owner creates the public repo `world-market-clock` under GitHub account `aon9669`
  2. Push `main` (after merging `feat/v1`)
  3. Enable Pages with source “GitHub Actions”
  4. The workflow builds with `BASE_PATH=/world-market-clock/` so the site is at `https://aon9669.github.io/world-market-clock/`
  5. No custom domain in v1

`.github/workflows/pages.yml`:

```yaml
name: Deploy to GitHub Pages
on:
  push:
    branches: [main]
  workflow_dispatch:
permissions:
  contents: read
  pages: write
  id-token: write
concurrency:
  group: pages
  cancel-in-progress: true
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: "lts/*"
          cache: npm
      - run: npm ci
      - run: npm test
      - run: npm run check:branding
      - run: npm run build
        env:
          BASE_PATH: /world-market-clock/
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist
  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```

Verify a non-root base still works:

```bash
BASE_PATH=/world-market-clock/ npm run build
```

Expected: `dist/index.html` and bundled JS reference `/world-market-clock/` assets, not `/assets/` at the site root only.

- [ ] **Step 4: Run the full deterministic suite**

Run: `npm test`

Expected: exit 0, including branding.

Run: `npm run check:branding`

Expected: `branding check ok`, exit 0.

Run: `BASE_PATH=/world-market-clock/ npm run build`

Expected: exit 0, correct prefixed assets.

- [ ] **Step 5: Commit**

```bash
git add README.md scripts/check-branding.mjs tests/branding.test.ts .github/workflows/pages.yml package.json
git commit -m "docs: add README, branding check, and GitHub Pages workflow"
```

**Stop here.** Do not `gh repo create`, do not push to `aon9669/world-market-clock`, and do not enable Pages until the project owner explicitly says to publish.

**Done when:** D1–D4 and D6 (workflow + configurable base) are satisfied locally; publish is blocked on the project go.

**Acceptance:** A1, D1, D2, D3, D4, D6.

---

### Pass 5 gate (the quality gate)

On the build machine, `cd the project directory`, branch `feat/v1`. One heavy command at a time.

1. `npm test`
   Expected: exit 0 (all Vitest files, including branding). This is D1.
2. `npm run check:branding`
   Expected: `branding check ok`, exit 0 (A1).
3. `BASE_PATH=/world-market-clock/ npm run build`
   Expected: exit 0; `dist/` exists; `index.html` uses the `/world-market-clock/` prefix (D2, D6).
4. `test -f README.md && test -f .github/workflows/pages.yml`
   Expected: both exist. README includes `the project directory`, “no paid services”, and “Holiday coverage: 2026 only” (D3).
5. `npx playwright test`
   Expected: skip with `visual check skipped: fixtures not present`, or PASS C3/C4/C9 if `fixtures/ref/` has the three PNGs. Report skip vs pass explicitly (D1).
6. pstack review of `git diff pass-4..HEAD` and a final scan of the whole tree against A1 and out-of-scope features (no ads, no tracking, no charts, no countdown, no lunch gaps, no 2027 holiday block). If clean, `git tag pass-5`.

Then report to the project owner: Pass 5 green (or which item failed). Ask before creating `aon9669/world-market-clock` or publishing Pages.

---

## Acceptance coverage

| ID | Task(s) | Pass gate |
|---|---|---|
| A1 | 23 (and 0 stub) | 5 |
| A2 | 12, 21 | 3, 4 |
| B1 | 4 | 1 |
| B2 | 2, 10 | 1, 2 |
| B3 | 4 | 1 |
| B4 | 6 | 2 |
| B5 | 3, 5 | 1 |
| B6 | 7 | 2 |
| B7 | 8 | 2 |
| B8 | 9, 13 | 2, 3 |
| B9 | 9 | 2 |
| B10 | 10 | 2 |
| B11 | 4 | 1 |
| B12 | 3 | 1 |
| C1 | 12, 13, 16 | 3 |
| C2 | 14 | 3 |
| C3 | 22 | 5 (skip if no fixtures) |
| C4 | 11, 22 | 5 (skip if no fixtures) |
| C5 | 19 | 4 |
| C6 | 13, 17, 18 | 4 |
| C7 | 17, 18, 20 | 4 |
| C8 | 20 | 4 |
| C9 | 21, 22 | 4 (CSS), 5 (viewport shot) |
| C10 | 15 | 3 |
| C11 | 19, 21 | 4 |
| D1 | 22, 23 | 5 |
| D2 | 0, 23 | 0, 5 |
| D3 | 23 | 5 |
| D4 | 23 + global | 5 |
| D5 | 0 | 0 |
| D6 | 0, 23 | 0, 5 |

Spec §7 error handling: Task 17 and Task 21. Holiday hook for v2: Task 3 `HolidayProvider` interface, no official-API implementation. GitHub publish: Task 23 stops before repo creation.

---

## Plan self-review

- **Spec coverage:** Every acceptance ID in spec §9 maps to at least one task and a pass gate in the table above. Locked decisions (name, v1 scope, GitHub Pages, 2026-only holidays, no lunch, no countdown, IANA DST, injectable now, SVG, configurable `BASE_PATH`) are in Global Constraints and in the tasks. Out-of-scope items are excluded from tasks and checked in Pass 4/5 pstack reviews.
- **Placeholders:** none. 2027 holidays are explicitly not shipped. Visual fixtures have a skip path. Repo publish is explicitly blocked on the project go.
- **Type consistency:** `MarketId`, `Market`, `LocalYmd`, `HolidayProvider`, `ClockPort`, `Settings`, `StorageAdapter`, `ThemeName`, `OverlapZone`, `renderClockFace`, `isOpen(market, instantMs, holidays)`, `handAngles(instantMs, displayOffsetMinutes)`, `arcStartDeg`, `activeOverlapZones`, `OFFSET_TOKENS`, `formatTimePill`, `fixedClock`, `FROZEN_UTC_MS` are defined once and reused.
- **Known tight spots for the builder:** Task 4's `atLocal` helper must use IANA offsets (re-read after the first guess near DST days). Task 9 must not double-rotate arcs. Task 22 must not be included in `npm test` so D1 stays browser-free. Wellington stays closed at the frozen instant even if a fixture looks orange.

---

## Addendum (2026-11-27) — display cities and Sky palette

These updates were made after the first design approval and are part of version 1.

1. **Display time zone.** The picker offers IANA cities (Bangkok, Tokyo, Hong Kong, Shanghai, Singapore, Sydney, Wellington, Mumbai, Dubai, Moscow, Johannesburg, Frankfurt, London, New York, Chicago, Los Angeles, UTC, Riyadh, Zurich, São Paulo, Toronto) above the fixed UTC offset list. Choosing a city stores the IANA zone and computes the offset at each tick, so daylight saving follows the city. Choosing an offset still uses a fixed offset. First visit writes the default offset so the dial does not jump later if the browser’s own daylight-saving offset changes.

2. **Sky palette.** Light and dark use the Sky tokens (open `#7CC4F2` / `#93D2FA`, closed `#E3E6EA` / `#475060`, overlap `#FDE68A` / `#FCD34D`, bezel `#1F3A5F` / `#0F1E33`, page `#FFFFFF` / `#0B1220`). Dark theme restyles the whole page, not only the dial. Text, numerals, hands, and ticks meet WCAG AA contrast (at least 4.5:1 for text, 3:1 for hands and ticks), covered by a unit test.

3. **Settings.** Light and Dark controls are in the gear panel. Mini-clock controls are updated in place so clicks and focus survive the one-second tick.

Where an earlier section of this document conflicts with this addendum, this addendum wins.
