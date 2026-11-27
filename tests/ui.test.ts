import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { mountApp } from "../src/app";
import { fixedClock } from "../src/clockPort";
import { renderClockFace } from "../src/render/ClockFace";
import { renderMiniClock } from "../src/render/MiniClock";
import { shouldFlipLabel } from "../src/render/geometry";
import { mountClock } from "../src/ui/clockMount";
import {
  defaultSettings,
  loadSettings,
  localStorageAdapter,
  memoryStore,
  STORAGE_KEYS,
} from "../src/ui/persistence";
import { mountSettings } from "../src/ui/Settings";
import { mountMarketList } from "../src/ui/MarketList";
import { mountMiniClocks } from "../src/ui/miniClockMount";
import { defaultHolidays } from "../src/session/holidayProvider";
import { MARKETS, marketById } from "../src/session/markets";
import { formatOffsetLabel, OFFSET_TOKENS } from "../src/session/offsets";
import { FROZEN_UTC_MS, FROZEN_DISPLAY_OFFSET_MINUTES, utcMs } from "./helpers";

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

describe("clock hands", () => {
  it("rotates hands to the UTC+7 10:55:04 angles", () => {
    const svg = face();
    const hour = svg.querySelector('[data-hand="hour"]')?.getAttribute("transform") ?? "";
    const minute = svg.querySelector('[data-hand="minute"]')?.getAttribute("transform") ?? "";
    const second = svg.querySelector('[data-hand="second"]')?.getAttribute("transform") ?? "";
    const expectedHour = (360 * (10 + 55 / 60 + 4 / 3600)) / 24;
    const expectedMinute = (360 * (55 + 4 / 60)) / 60;
    const expectedSecond = (360 * 4) / 60;
    const read = (t: string) => Number(/rotate\(([-\d.]+)/.exec(t)?.[1]);
    expect(read(hour)).toBeCloseTo(expectedHour, 1);
    expect(read(minute)).toBeCloseTo(expectedMinute, 1);
    expect(read(second)).toBeCloseTo(expectedSecond, 1);
  });
});

function getComputedOrAttrColor(el: Element | null): string {
  if (!el) return "";
  return el.getAttribute("stroke") || el.getAttribute("fill") || "";
}

describe("session arcs", () => {
  it("draws 18 arcs using Sky open/closed tokens with catalogue labels and Wellington closed at the frozen instant", () => {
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

    const darkSvg = face("dark");
    expect(getComputedOrAttrColor(darkSvg.querySelector('[data-market="wellington"]'))).toMatch(
      /#475060/i
    );
    expect(getComputedOrAttrColor(darkSvg.querySelector('[data-market="tokyo"]'))).toMatch(
      /#93D2FA/i
    );
  });
});

describe("overlap wedges and city dots", () => {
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
});

describe("mountClock", () => {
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
});

describe("mountSettings", () => {
  it("lists every offset token, places Light/Dark inside the gear panel, and persists timezone and theme changes", () => {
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
    const panel = root.querySelector("[data-settings-panel]") as HTMLElement;
    const gearBtn = root.querySelector("[data-settings-toggle]") as HTMLButtonElement;
    const lightBtn = root.querySelector('[data-theme="light"]') as HTMLButtonElement;
    const darkBtn = root.querySelector('[data-theme="dark"]') as HTMLButtonElement;

    expect(panel.hidden).toBe(true);
    expect(panel.contains(lightBtn)).toBe(true);
    expect(panel.contains(darkBtn)).toBe(true);

    gearBtn.click();
    expect(panel.hidden).toBe(false);

    const select = root.querySelector("select[data-timezone-picker]") as HTMLSelectElement;
    const groups = [...select.querySelectorAll("optgroup")];
    expect(groups.map((g) => g.label)).toEqual(["Cities", "UTC offsets"]);
    const offsetOptions = [...groups[1].querySelectorAll("option")];
    expect(offsetOptions.map((o) => o.value)).toEqual([...OFFSET_TOKENS]);
    expect(offsetOptions.map((o) => o.textContent)).toEqual(
      OFFSET_TOKENS.map((t) => formatOffsetLabel(t))
    );
    expect(offsetOptions[0].textContent).toBe("UTC\u221212");
    select.value = "+0";
    select.dispatchEvent(new Event("change"));
    expect(current.utcOffset).toBe("+0");
    darkBtn.click();
    expect(current.theme).toBe("dark");
    const loaded = loadSettings(store, 7 * 60);
    expect(loaded.utcOffset).toBe("+0");
    expect(loaded.theme).toBe("dark");
  });
});

describe("mountMarketList", () => {
  it("colours the frozen list with Sky open/closed colours and has no countdown text", () => {
    const root = document.createElement("div");
    document.body.appendChild(root);
    mountMarketList(root, { instantMs: FROZEN_UTC_MS, holidays: defaultHolidays, initiallyVisible: true });
    const tokyo = root.querySelector('[data-market-row="tokyo"]') as HTMLElement;
    const wel = root.querySelector('[data-market-row="wellington"]') as HTMLElement;
    expect(tokyo.style.color || getComputedStyle(tokyo).color).toMatch(
      /#0B5CAD|rgb\(11,\s*92,\s*173\)/i
    );
    expect(wel.style.color || getComputedStyle(wel).color).toMatch(
      /#475569|rgb\(71,\s*85,\s*105\)/i
    );
    expect(root.textContent).not.toMatch(/closes in|opens in|\bin \d+h\b/i);
    expect(root.querySelectorAll("[data-market-row]")).toHaveLength(18);
    root.remove();
  });
});

describe("mountMiniClocks", () => {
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
});

describe("mountApp layout and responsive CSS", () => {
  it("composes title, face, pill, show markets, how it works, and no countdown", () => {
    const root = document.createElement("div");
    document.body.appendChild(root);
    const store = memoryStore();
    const { stop } = mountApp(root, {
      clock: fixedClock(FROZEN_UTC_MS),
      store,
      displayOffsetMinutes: 7 * 60,
    });
    expect(root.querySelector("h1")?.textContent).toBe("World Market Clock");
    expect(root.querySelector("svg")).not.toBeNull();
    expect(root.querySelector("[data-time-pill]")?.textContent).toBe("UTC+7:00 10:55:04");
    expect(root.textContent).toMatch(/show markets/i);
    expect(root.textContent).toMatch(/how it works/i);
    expect(root.textContent).not.toMatch(/closes in|opens in|\bin \d+h\b/i);
    expect(root.querySelector("[data-hamburger]")).toBeNull();

    // How it works matches 89e5813 wording verbatim except Orange -> Blue and mint -> yellow
    const howPanel = root.querySelector("[data-how-it-works-panel]") as HTMLElement;
    expect(howPanel.querySelector(".wmc-how-body")?.textContent).toBe(
      "World Market Clock shows 18 major cash-equity sessions on one 24-hour dial. 24 sits at the top. Blue arcs are markets that are open right now; gray arcs are closed because of the weekend, a holiday, or being outside regular hours. The yellow wedges mark high-activity overlap hours (those windows are defined in UTC). Use the gear to pick a display timezone, a light or dark clock, and small clocks for individual markets. Each market uses its own local time zone, including daylight saving. Holiday coverage is 2026 only."
    );

    // C6: changing timezone picker updates pill and rotates arcs
    const select = root.querySelector("select[data-timezone-picker]") as HTMLSelectElement;
    select.value = "+0";
    select.dispatchEvent(new Event("change"));
    expect(root.querySelector("[data-time-pill]")?.textContent).toBe("UTC+0:00 03:55:04");

    stop();
    root.remove();
  });

  it("includes the four responsive clock breakpoints in styles.css and World Market Clock in index.html", () => {
    const css = readFileSync(path.join(process.cwd(), "src/styles.css"), "utf8");
    expect(css).toContain("max-width: 1069px");
    expect(css).toContain("max-width: 760px");
    expect(css).toContain("max-width: 675px");
    expect(css).toContain("max-width: 538px");

    const html = readFileSync(path.join(process.cwd(), "index.html"), "utf8");
    expect(html).toContain("<title>World Market Clock</title>");
  });
});

describe("U20 / C8 mini-clock in-place tick updates", () => {
  it("updates mini-clock SVGs in place across ticks so remove button focus and clicks survive", () => {
    vi.useFakeTimers();
    const root = document.createElement("div");
    document.body.appendChild(root);
    let nowMs = FROZEN_UTC_MS;
    const store = memoryStore();
    const { stop } = mountApp(root, {
      clock: { now: () => nowMs },
      store,
      displayOffsetMinutes: 7 * 60,
      initialSettings: { miniClocks: ["london", "tokyo"] },
    });

    try {
      expect(root.querySelector('svg[data-mini-clock="london"]')?.textContent).toMatch(/03:55:04/);
      const removeBtn = root.querySelector(
        '[data-mini-clock-card="london"] .wmc-mini-remove-btn'
      ) as HTMLButtonElement;
      const clearBtn = root.querySelector(".wmc-mini-clear-btn") as HTMLButtonElement;
      expect(removeBtn).not.toBeNull();
      expect(clearBtn).not.toBeNull();

      removeBtn.focus();
      expect(document.activeElement).toBe(removeBtn);

      // Advance clock and trigger the 1-second tick
      nowMs += 1000;
      vi.advanceTimersByTime(1000);

      // SVG updated to the new second, while card/buttons stayed connected and focused
      expect(root.querySelector('svg[data-mini-clock="london"]')?.textContent).toMatch(/03:55:05/);
      expect(removeBtn.isConnected).toBe(true);
      expect(clearBtn.isConnected).toBe(true);
      expect(root.querySelector('[data-mini-clock-card="london"] .wmc-mini-remove-btn')).toBe(
        removeBtn
      );
      expect(document.activeElement).toBe(removeBtn);

      // Clicking the surviving button removes London and persists
      removeBtn.click();
      expect(root.querySelector('svg[data-mini-clock="london"]')).toBeNull();
      expect(root.querySelector('svg[data-mini-clock="tokyo"]')).not.toBeNull();
      expect(loadSettings(store, 7 * 60).miniClocks).toEqual(["tokyo"]);
    } finally {
      stop();
      root.remove();
      vi.useRealTimers();
    }
  });
});

function pathStartDeg(d: string, cx: number, cy: number): number {
  const m = /^M\s*([-\d.]+)\s+([-\d.]+)/.exec(d);
  if (!m) throw new Error(`Cannot parse M command from path: ${d}`);
  const x = Number(m[1]);
  const y = Number(m[2]);
  return ((Math.atan2(x - cx, cy - y) * 180) / Math.PI + 360) % 360;
}

describe("mutant-killing UI and geometry tests (M10, M13, M14, M15, M16)", () => {
  it("M10: mini-clock hands show the market's local time rather than UTC", () => {
    const tokyoSvg = renderMiniClock({
      market: marketById("tokyo"),
      instantMs: FROZEN_UTC_MS,
      theme: "light",
      holidays: defaultHolidays,
    });
    const handGroups = [...tokyoSvg.querySelectorAll("g[transform]")];
    expect(handGroups.length).toBeGreaterThanOrEqual(3);
    const hourRot = Number(/rotate\(([-\d.]+)/.exec(handGroups[0].getAttribute("transform") ?? "")?.[1]);
    // 03:55:04 UTC = 12:55:04 JST -> ~193.77 deg (UTC would be ~58.77 deg)
    const expectedJstHourDeg = (360 * (12 + 55 / 60 + 4 / 3600)) / 24;
    expect(hourRot).toBeCloseTo(expectedJstHourDeg, 1);
  });

  it("M13: the main clock ticks and updates time pill and hands after the tick interval", () => {
    vi.useFakeTimers();
    const root = document.createElement("div");
    document.body.appendChild(root);
    let nowMs = FROZEN_UTC_MS;
    const { stop } = mountClock(root, {
      clock: { now: () => nowMs },
      displayOffsetMinutes: FROZEN_DISPLAY_OFFSET_MINUTES,
      theme: "light",
      holidays: defaultHolidays,
    });

    try {
      expect(root.querySelector("[data-time-pill]")?.textContent).toBe("UTC+7:00 10:55:04");
      const secBefore = root.querySelector('[data-hand="second"]')?.getAttribute("transform");
      expect(secBefore).toContain("rotate(24 ");

      nowMs += 1000;
      vi.advanceTimersByTime(1000);

      expect(root.querySelector("[data-time-pill]")?.textContent).toBe("UTC+7:00 10:55:05");
      const secAfter = root.querySelector('[data-hand="second"]')?.getAttribute("transform");
      expect(secAfter).toContain("rotate(30 ");
    } finally {
      stop();
      root.remove();
      vi.useRealTimers();
    }
  });

  it("M14: overlap wedges rotate with the display time zone", () => {
    const zone3Instant = utcMs("2026-06-10T14:00:00Z"); // Zone 3: 12:30–17:00 UTC
    const svgUtc7 = renderClockFace({
      instantMs: zone3Instant,
      displayOffsetMinutes: 7 * 60,
      theme: "light",
      holidays: defaultHolidays,
      markets: MARKETS,
    });
    const svgUtc0 = renderClockFace({
      instantMs: zone3Instant,
      displayOffsetMinutes: 0,
      theme: "light",
      holidays: defaultHolidays,
      markets: MARKETS,
    });

    const d7 = svgUtc7.querySelector('[data-overlap-zone="3"]')?.getAttribute("d") ?? "";
    const d0 = svgUtc0.querySelector('[data-overlap-zone="3"]')?.getAttribute("d") ?? "";
    // 12:30 UTC in UTC+7 is 19:30 -> 292.5 deg; in UTC+0 is 12:30 -> 187.5 deg
    expect(pathStartDeg(d7, 303, 303)).toBeCloseTo(292.5, 1);
    expect(pathStartDeg(d0, 303, 303)).toBeCloseTo(187.5, 1);
  });

  it("M15: mini-clock arc is drawn at the market's local open angle", () => {
    for (const [id, expectedDeg] of [
      ["tokyo", 135],
      ["london", 120],
    ] as const) {
      const svg = renderMiniClock({
        market: marketById(id),
        instantMs: FROZEN_UTC_MS,
        theme: "light",
        holidays: defaultHolidays,
      });
      const sessionPath = [...svg.querySelectorAll("path")].find((p) =>
        ["#7CC4F2", "#E3E6EA"].includes((p.getAttribute("fill") ?? "").toUpperCase())
      );
      expect(sessionPath, id).toBeDefined();
      expect(pathStartDeg(sessionPath!.getAttribute("d") ?? "", 99.5, 95)).toBeCloseTo(expectedDeg, 1);
    }
  });

  it("M16: clicking the × close button invokes removal and removes that mini clock", () => {
    const root = document.createElement("div");
    const removed: string[] = [];
    mountMiniClocks(root, {
      ids: ["london", "tokyo"],
      instantMs: FROZEN_UTC_MS,
      theme: "light",
      holidays: defaultHolidays,
      onRemove: (id) => removed.push(id),
    });
    const closeBtn = root.querySelector(
      '[data-mini-clock-card="tokyo"] .wmc-mini-remove-btn'
    ) as HTMLButtonElement;
    expect(closeBtn).not.toBeNull();
    closeBtn.click();
    expect(removed).toEqual(["tokyo"]);
  });
});

describe("Fix 9: persist first-visit default display offset", () => {
  it("writes default offset to wmc.utcOffset on first visit and keeps displayed offset and face unchanged across viewer DST switch", () => {
    window.localStorage.clear();
    expect(window.localStorage.getItem(STORAGE_KEYS.utcOffset)).toBeNull();

    // First visit: viewer's browser offset is UTC-4 (-240 minutes, e.g. EDT in July)
    const root1 = document.createElement("div");
    document.body.appendChild(root1);
    const app1 = mountApp(root1, {
      clock: fixedClock(FROZEN_UTC_MS),
      store: localStorageAdapter(),
      displayOffsetMinutes: -240,
    });

    expect(window.localStorage.getItem(STORAGE_KEYS.utcOffset)).toBe("-4");
    const pillVisit1 = root1.querySelector("[data-time-pill]")?.textContent;
    // 2026-11-27T03:55:04Z in UTC−4 is 23:55:04 (previous evening)
    expect(pillVisit1).toBe("UTC\u22124:00 23:55:04");
    const hourTransformVisit1 = root1
      .querySelector('[data-hand="hour"]')
      ?.getAttribute("transform");
    const tokyoArcVisit1 = root1
      .querySelector('[data-market="tokyo"] path')
      ?.getAttribute("d");

    app1.stop();
    root1.remove();

    // Second visit: viewer's own DST switches to UTC−5 (-300 minutes, e.g. EST in winter)
    const root2 = document.createElement("div");
    document.body.appendChild(root2);
    const app2 = mountApp(root2, {
      clock: fixedClock(FROZEN_UTC_MS),
      store: localStorageAdapter(),
      displayOffsetMinutes: -300,
    });

    try {
      expect(window.localStorage.getItem(STORAGE_KEYS.utcOffset)).toBe("-4");
      expect(root2.querySelector("[data-time-pill]")?.textContent).toBe("UTC\u22124:00 23:55:04");
      expect(root2.querySelector('[data-hand="hour"]')?.getAttribute("transform")).toBe(
        hourTransformVisit1
      );
      expect(root2.querySelector('[data-market="tokyo"] path')?.getAttribute("d")).toBe(
        tokyoArcVisit1
      );
    } finally {
      app2.stop();
      root2.remove();
      window.localStorage.clear();
    }
  });
});

describe("Item 1: one-step timezone control next to time pill + gear panel auto-close and sync", () => {
  it("changes timezone in one step from data-timezone-quick without opening the gear, rotates hand and all 18 arcs by 360*dmin/1440, keeps open states unchanged, syncs gear picker, and persists across reload even with pre-saved wmc.utcOffset", () => {
    window.localStorage.clear();
    window.localStorage.setItem(STORAGE_KEYS.utcOffset, "-8");

    const root1 = document.createElement("div");
    document.body.appendChild(root1);
    const app1 = mountApp(root1, {
      clock: fixedClock(FROZEN_UTC_MS),
      store: localStorageAdapter(),
      displayOffsetMinutes: 7 * 60,
    });

    try {
      const pill = root1.querySelector("[data-time-pill]") as HTMLElement;
      const quick = root1.querySelector("[data-timezone-quick]") as HTMLSelectElement;
      const gearSelect = root1.querySelector("select[data-timezone-picker]") as HTMLSelectElement;
      const panel = root1.querySelector("[data-settings-panel]") as HTMLElement;
      const gearBtn = root1.querySelector("[data-settings-toggle]") as HTMLButtonElement;

      expect(quick).not.toBeNull();
      expect(quick.parentElement?.closest(".wmc-bottom-centre")).not.toBeNull();
      expect(panel.hidden).toBe(true);
      expect(pill.textContent).toBe("UTC\u22128:00 19:55:04");
      expect(quick.value).toBe("-8");
      expect(gearSelect.value).toBe("-8");

      const readRot = (el: Element | null) =>
        Number(/rotate\(([-\d.]+)/.exec(el?.getAttribute("transform") ?? "")?.[1]);
      const hourBefore = readRot(root1.querySelector('[data-hand="hour"]'));
      const arcsBefore = new Map<string, number>();
      const openStatesBefore = new Map<string, string>();
      for (const g of root1.querySelectorAll("[data-main-clock] [data-market]")) {
        const id = g.getAttribute("data-market")!;
        arcsBefore.set(id, pathStartDeg(g.querySelector("path")!.getAttribute("d")!, 303, 303));
        openStatesBefore.set(id, g.getAttribute("data-open")!);
      }
      expect(arcsBefore.size).toBe(18);

      // Pick UTC−5 directly from the quick picker without touching the gear
      quick.value = "-5";
      quick.dispatchEvent(new Event("change"));

      expect(panel.hidden).toBe(true);
      expect(pill.textContent).toBe("UTC\u22125:00 22:55:04");
      expect(gearSelect.value).toBe("-5");
      expect(window.localStorage.getItem(STORAGE_KEYS.utcOffset)).toBe("-5");

      // dmin = (-5 - (-8)) * 60 = +180 minutes -> +45 deg
      const expectedDeltaDeg = (360 * 180) / 1440;
      const hourAfter = readRot(root1.querySelector('[data-hand="hour"]'));
      expect(((hourAfter - hourBefore) % 360 + 360) % 360).toBeCloseTo(expectedDeltaDeg, 3);

      for (const g of root1.querySelectorAll("[data-main-clock] [data-market]")) {
        const id = g.getAttribute("data-market")!;
        const afterDeg = pathStartDeg(g.querySelector("path")!.getAttribute("d")!, 303, 303);
        const beforeDeg = arcsBefore.get(id)!;
        expect(((afterDeg - beforeDeg) % 360 + 360) % 360).toBeCloseTo(expectedDeltaDeg, 2);
        expect(g.getAttribute("data-open")).toBe(openStatesBefore.get(id));
      }

      // Opening gear and picking there closes the panel and syncs quick picker
      gearBtn.click();
      expect(panel.hidden).toBe(false);
      gearSelect.value = "+7";
      gearSelect.dispatchEvent(new Event("change"));
      expect(panel.hidden).toBe(true);
      expect(gearBtn.getAttribute("aria-expanded")).toBe("false");
      expect(quick.value).toBe("+7");
      expect(pill.textContent).toBe("UTC+7:00 10:55:04");

      // Outside click closes open gear panel
      gearBtn.click();
      expect(panel.hidden).toBe(false);
      document.body.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      expect(panel.hidden).toBe(true);
      expect(gearBtn.getAttribute("aria-expanded")).toBe("false");

      // Escape closes open gear panel
      gearBtn.click();
      expect(panel.hidden).toBe(false);
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      expect(panel.hidden).toBe(true);
      expect(gearBtn.getAttribute("aria-expanded")).toBe("false");

      // Switch back to -5 via quick picker and verify reload persistence
      quick.value = "-5";
      quick.dispatchEvent(new Event("change"));
    } finally {
      app1.stop();
      root1.remove();
    }

    const root2 = document.createElement("div");
    document.body.appendChild(root2);
    const app2 = mountApp(root2, {
      clock: fixedClock(FROZEN_UTC_MS),
      store: localStorageAdapter(),
      displayOffsetMinutes: 7 * 60,
    });
    try {
      expect(root2.querySelector("[data-time-pill]")?.textContent).toBe("UTC\u22125:00 22:55:04");
      expect((root2.querySelector("[data-timezone-quick]") as HTMLSelectElement).value).toBe("-5");
      expect((root2.querySelector("select[data-timezone-picker]") as HTMLSelectElement).value).toBe(
        "-5"
      );
    } finally {
      app2.stop();
      root2.remove();
      window.localStorage.clear();
    }
  });
});

describe("Item 2: Cities (IANA zones, automatic DST at each tick, city -> offset -> city persistence)", () => {
  it("lists Cities optgroup above UTC offsets in exact required order and covers all 18 market zones", () => {
    const root = document.createElement("div");
    document.body.appendChild(root);
    const app = mountApp(root, {
      clock: fixedClock(FROZEN_UTC_MS),
      store: memoryStore(),
      displayOffsetMinutes: 0,
    });
    try {
      for (const selector of ["[data-timezone-quick]", "select[data-timezone-picker]"]) {
        const sel = root.querySelector(selector) as HTMLSelectElement;
        const groups = [...sel.querySelectorAll("optgroup")];
        expect(groups.map((g) => g.label)).toEqual(["Cities", "UTC offsets"]);
        const cityOpts = [...groups[0].querySelectorAll("option")].map((o) => ({
          label: o.textContent,
          value: o.value,
        }));
        expect(cityOpts.slice(0, 17)).toEqual([
          { label: "Bangkok", value: "Asia/Bangkok" },
          { label: "Tokyo", value: "Asia/Tokyo" },
          { label: "Hong Kong", value: "Asia/Hong_Kong" },
          { label: "Shanghai", value: "Asia/Shanghai" },
          { label: "Singapore", value: "Asia/Singapore" },
          { label: "Sydney", value: "Australia/Sydney" },
          { label: "Wellington", value: "Pacific/Auckland" },
          { label: "Mumbai", value: "Asia/Kolkata" },
          { label: "Dubai", value: "Asia/Dubai" },
          { label: "Moscow", value: "Europe/Moscow" },
          { label: "Johannesburg", value: "Africa/Johannesburg" },
          { label: "Frankfurt", value: "Europe/Berlin" },
          { label: "London", value: "Europe/London" },
          { label: "New York", value: "America/New_York" },
          { label: "Chicago", value: "America/Chicago" },
          { label: "Los Angeles", value: "America/Los_Angeles" },
          { label: "UTC", value: "Etc/UTC" },
        ]);
        const cityValues = new Set(cityOpts.map((c) => c.value));
        for (const m of MARKETS) {
          expect(cityValues.has(m.ianaTz), `missing market zone ${m.ianaTz}`).toBe(true);
        }
      }
    } finally {
      app.stop();
      root.remove();
    }
  });

  it("computes display offset from wmc.timeZone at each tick (New York UTC−5 on 2026-12-01 and UTC−4 on 2026-07-01; Bangkok UTC+7) and rotates face, hands, wedges, and dots", () => {
    vi.useFakeTimers();
    window.localStorage.clear();
    let nowMs = utcMs("2026-12-01T14:30:00Z"); // Zone 3 overlap active (12:30–17:00 UTC)
    const root = document.createElement("div");
    document.body.appendChild(root);
    const app = mountApp(root, {
      clock: { now: () => nowMs },
      store: localStorageAdapter(),
      displayOffsetMinutes: 0,
    });

    try {
      const quick = root.querySelector("[data-timezone-quick]") as HTMLSelectElement;
      const pill = root.querySelector("[data-time-pill]") as HTMLElement;

      // Pick New York on 2026-12-01 -> EST (UTC−5), 14:30 UTC = 09:30:00 EST
      quick.value = "America/New_York";
      quick.dispatchEvent(new Event("change"));
      expect(window.localStorage.getItem(STORAGE_KEYS.timeZone)).toBe("America/New_York");
      expect(window.localStorage.getItem(STORAGE_KEYS.utcOffset)).toBeNull();
      expect(pill.textContent).toBe("New York UTC\u22125:00 09:30:00");

      const readRot = (el: Element | null) =>
        Number(/rotate\(([-\d.]+)/.exec(el?.getAttribute("transform") ?? "")?.[1]);
      expect(readRot(root.querySelector('[data-hand="hour"]'))).toBeCloseTo((360 * 9.5) / 24, 2);
      // Zone 3 starts 12:30 UTC = 07:30 EST -> 112.5 deg
      const wedgeDec = root.querySelector('[data-overlap-zone="3"]')?.getAttribute("d") ?? "";
      expect(pathStartDeg(wedgeDec, 303, 303)).toBeCloseTo(112.5, 1);
      // New York dot at local midnight = 00:00 display -> top (303, 303 - 85 = 218)
      const nyDotDec = root.querySelector('[data-city-dot="newyork"]');
      expect(Number(nyDotDec?.getAttribute("cx"))).toBeCloseTo(303, 1);
      expect(Number(nyDotDec?.getAttribute("cy"))).toBeCloseTo(218, 1);

      // Advance clock to 2026-07-01T14:30:00Z -> EDT (UTC−4), 14:30 UTC = 10:30:00 EDT on tick
      nowMs = utcMs("2026-07-01T14:30:00Z");
      vi.advanceTimersByTime(1000);
      expect(pill.textContent).toBe("New York UTC\u22124:00 10:30:00");
      expect(readRot(root.querySelector('[data-hand="hour"]'))).toBeCloseTo((360 * 10.5) / 24, 2);
      // Zone 3 starts 12:30 UTC = 08:30 EDT -> 127.5 deg
      const wedgeJul = root.querySelector('[data-overlap-zone="3"]')?.getAttribute("d") ?? "";
      expect(pathStartDeg(wedgeJul, 303, 303)).toBeCloseTo(127.5, 1);

      // Pick Bangkok -> UTC+7 year-round (14:30 UTC = 21:30:00 ICT)
      quick.value = "Asia/Bangkok";
      quick.dispatchEvent(new Event("change"));
      expect(pill.textContent).toBe("Bangkok UTC+7:00 21:30:00");
    } finally {
      app.stop();
      root.remove();
      window.localStorage.clear();
      vi.useRealTimers();
    }
  });

  it("supports switching city -> offset -> city and keeps the selected item after reload", () => {
    window.localStorage.clear();
    const mountOnce = () => {
      const root = document.createElement("div");
      document.body.appendChild(root);
      const app = mountApp(root, {
        clock: fixedClock(FROZEN_UTC_MS),
        store: localStorageAdapter(),
        displayOffsetMinutes: 0,
      });
      return { root, app };
    };

    // 1. Pick city (Bangkok)
    const s1 = mountOnce();
    const q1 = s1.root.querySelector("[data-timezone-quick]") as HTMLSelectElement;
    q1.value = "Asia/Bangkok";
    q1.dispatchEvent(new Event("change"));
    expect(s1.root.querySelector("[data-time-pill]")?.textContent).toBe("Bangkok UTC+7:00 10:55:04");
    expect(window.localStorage.getItem(STORAGE_KEYS.timeZone)).toBe("Asia/Bangkok");
    expect(window.localStorage.getItem(STORAGE_KEYS.utcOffset)).toBeNull();
    s1.app.stop();
    s1.root.remove();

    // Reload -> Bangkok still selected, switch to offset -5
    const s2 = mountOnce();
    const q2 = s2.root.querySelector("[data-timezone-quick]") as HTMLSelectElement;
    const p2 = s2.root.querySelector("select[data-timezone-picker]") as HTMLSelectElement;
    expect(q2.value).toBe("Asia/Bangkok");
    expect(p2.value).toBe("Asia/Bangkok");
    expect(s2.root.querySelector("[data-time-pill]")?.textContent).toBe("Bangkok UTC+7:00 10:55:04");

    q2.value = "-5";
    q2.dispatchEvent(new Event("change"));
    expect(s2.root.querySelector("[data-time-pill]")?.textContent).toBe("UTC\u22125:00 22:55:04");
    expect(window.localStorage.getItem(STORAGE_KEYS.timeZone)).toBeNull();
    expect(window.localStorage.getItem(STORAGE_KEYS.utcOffset)).toBe("-5");
    s2.app.stop();
    s2.root.remove();

    // Reload -> -5 selected, switch to city (New York)
    const s3 = mountOnce();
    const q3 = s3.root.querySelector("[data-timezone-quick]") as HTMLSelectElement;
    expect(q3.value).toBe("-5");
    expect(s3.root.querySelector("[data-time-pill]")?.textContent).toBe("UTC\u22125:00 22:55:04");

    q3.value = "America/New_York";
    q3.dispatchEvent(new Event("change"));
    expect(s3.root.querySelector("[data-time-pill]")?.textContent).toBe("New York UTC\u22125:00 22:55:04");
    s3.app.stop();
    s3.root.remove();

    // Final reload -> New York remains selected in both pickers
    const s4 = mountOnce();
    try {
      expect((s4.root.querySelector("[data-timezone-quick]") as HTMLSelectElement).value).toBe(
        "America/New_York"
      );
      expect((s4.root.querySelector("select[data-timezone-picker]") as HTMLSelectElement).value).toBe(
        "America/New_York"
      );
      expect(s4.root.querySelector("[data-time-pill]")?.textContent).toBe(
        "New York UTC\u22125:00 22:55:04"
      );
    } finally {
      s4.app.stop();
      s4.root.remove();
      window.localStorage.clear();
    }
  });
});

describe("Fix Loop 2 non-blocking polish (N1, N2, N3, N5)", () => {
  it("N1 & N2: returns focus to gear button when settings panel auto-closes and includes 'Zone' in quick picker accessible name", () => {
    const root = document.createElement("div");
    document.body.appendChild(root);
    const app = mountApp(root, {
      clock: fixedClock(FROZEN_UTC_MS),
      store: memoryStore(),
      displayOffsetMinutes: 0,
    });
    try {
      const quick = root.querySelector("[data-timezone-quick]") as HTMLSelectElement;
      expect(quick.getAttribute("aria-label") ?? "").toContain("Zone");

      const gearBtn = root.querySelector("[data-settings-toggle]") as HTMLButtonElement;
      const gearSelect = root.querySelector("select[data-timezone-picker]") as HTMLSelectElement;
      gearBtn.click();
      gearSelect.focus();
      expect(document.activeElement).toBe(gearSelect);

      gearSelect.value = "Asia/Bangkok";
      gearSelect.dispatchEvent(new Event("change"));
      expect((root.querySelector("[data-settings-panel]") as HTMLElement).hidden).toBe(true);
      expect(document.activeElement).toBe(gearBtn);
    } finally {
      app.stop();
      root.remove();
    }
  });

  it("N3: loading with a URL ?offset= override never deletes a saved wmc.timeZone when unrelated settings change, unless the user picks an offset", () => {
    window.localStorage.clear();
    window.localStorage.setItem(STORAGE_KEYS.timeZone, "America/New_York");

    const root = document.createElement("div");
    document.body.appendChild(root);
    const app = mountApp(root, {
      clock: fixedClock(FROZEN_UTC_MS),
      store: localStorageAdapter(),
      displayOffsetMinutes: 0,
      initialSettings: { utcOffset: "+7" },
    });

    try {
      // Session displays the URL offset (+7)
      expect(root.querySelector("[data-time-pill]")?.textContent).toBe("UTC+7:00 10:55:04");
      expect(window.localStorage.getItem(STORAGE_KEYS.timeZone)).toBe("America/New_York");

      // Changing theme and ticking a mini clock must NOT erase wmc.timeZone
      (root.querySelector('[data-theme="dark"]') as HTMLButtonElement).click();
      const londonCb = root.querySelector('input[data-mini-clock="london"]') as HTMLInputElement;
      londonCb.checked = true;
      londonCb.dispatchEvent(new Event("change"));

      expect(window.localStorage.getItem(STORAGE_KEYS.theme)).toBe("dark");
      expect(window.localStorage.getItem(STORAGE_KEYS.miniClocks)).toBe('["london"]');
      expect(window.localStorage.getItem(STORAGE_KEYS.timeZone)).toBe("America/New_York");
      expect(window.localStorage.getItem(STORAGE_KEYS.utcOffset)).toBeNull();

      // Explicitly picking an offset DOES replace wmc.timeZone
      const quick = root.querySelector("[data-timezone-quick]") as HTMLSelectElement;
      quick.value = "-5";
      quick.dispatchEvent(new Event("change"));
      expect(window.localStorage.getItem(STORAGE_KEYS.timeZone)).toBeNull();
      expect(window.localStorage.getItem(STORAGE_KEYS.utcOffset)).toBe("-5");
    } finally {
      app.stop();
      root.remove();
      window.localStorage.clear();
    }
  });

  it("N5: selecting UTC (Etc/UTC) under Cities renders 'UTC+0:00 hh:mm:ss' without duplicating 'UTC'", () => {
    const root = document.createElement("div");
    document.body.appendChild(root);
    const app = mountApp(root, {
      clock: fixedClock(FROZEN_UTC_MS),
      store: memoryStore(),
      displayOffsetMinutes: 7 * 60,
    });
    try {
      const quick = root.querySelector("[data-timezone-quick]") as HTMLSelectElement;
      quick.value = "Etc/UTC";
      quick.dispatchEvent(new Event("change"));
      const pillText = root.querySelector("[data-time-pill]")?.textContent ?? "";
      expect(pillText).toBe("UTC+0:00 03:55:04");
      expect(pillText).not.toMatch(/^UTC\s+UTC/);
    } finally {
      app.stop();
      root.remove();
    }
  });
});
