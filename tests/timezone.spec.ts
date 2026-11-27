import { test, expect, type Page } from "@playwright/test";

const FROZEN_ISO = "2026-11-27T03:55:04Z";
const FROZEN_MS = Date.parse(FROZEN_ISO);

function posMod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

function parseRotateDeg(transform: string | null): number {
  const m = /rotate\(([-\d.]+)/.exec(transform ?? "");
  return m ? Number(m[1]) : Number.NaN;
}

function pathStartDeg(d: string | null, cx = 303, cy = 303): number {
  const m = /^M\s*([-\d.]+)\s+([-\d.]+)/.exec(d ?? "");
  if (!m) return Number.NaN;
  const x = Number(m[1]);
  const y = Number(m[2]);
  return posMod((Math.atan2(x - cx, cy - y) * 180) / Math.PI, 360);
}

async function assertFaceUncovered(page: Page): Promise<void> {
  const panelHidden = await page.locator("[data-settings-panel]").evaluate((el) => (el as HTMLElement).hidden);
  expect(panelHidden).toBe(true);
  const hitInsideFace = await page.evaluate(() => {
    const face = document.querySelector(".clock-face svg");
    if (!face) return false;
    const rect = face.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const topEl = document.elementFromPoint(cx, cy);
    return Boolean(topEl && face.contains(topEl));
  });
  expect(hitInsideFace).toBe(true);
}

test("one-step timezone picker next to pill works at 1280px and 390px, keeps face uncovered, rotates arcs/hand, and persists over pre-saved offset", async ({
  page,
}) => {
  await page.addInitScript((ms: number) => {
    (window as unknown as { __WMC_FIXED_NOW?: number }).__WMC_FIXED_NOW = ms;
  }, FROZEN_MS);

  // Pre-seed wmc.utcOffset = "-8" before first load
  await page.goto("/");
  await page.evaluate(() => {
    window.localStorage.clear();
    window.localStorage.setItem("wmc.utcOffset", "-8");
  });

  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    await page.evaluate(() => {
      window.localStorage.setItem("wmc.utcOffset", "-8");
    });
    await page.reload();

    const pill = page.locator("[data-time-pill]");
    const quick = page.locator("[data-timezone-quick]");
    await expect(pill).toBeVisible();
    await expect(quick).toBeVisible();
    await expect(pill).toHaveText("UTC\u22128:00 19:55:04");

    const hourBefore = parseRotateDeg(await page.locator('[data-hand="hour"]').getAttribute("transform"));
    const arcsBefore = await page.$$eval("[data-main-clock] [data-market]", (els) =>
      els.map((el) => ({
        id: el.getAttribute("data-market") ?? "",
        open: el.getAttribute("data-open") ?? "",
        d: el.querySelector("path")?.getAttribute("d") ?? "",
      }))
    );
    expect(arcsBefore).toHaveLength(18);

    // One-step pick of UTC−5 without opening gear
    await quick.selectOption("-5");

    await expect(pill).toHaveText("UTC\u22125:00 22:55:04");
    await assertFaceUncovered(page);

    const expectedDelta = (360 * 180) / 1440; // +45 deg
    const hourAfter = parseRotateDeg(await page.locator('[data-hand="hour"]').getAttribute("transform"));
    expect(posMod(hourAfter - hourBefore, 360)).toBeCloseTo(expectedDelta, 2);

    const arcsAfter = await page.$$eval("[data-main-clock] [data-market]", (els) =>
      els.map((el) => ({
        id: el.getAttribute("data-market") ?? "",
        open: el.getAttribute("data-open") ?? "",
        d: el.querySelector("path")?.getAttribute("d") ?? "",
      }))
    );
    for (let i = 0; i < arcsBefore.length; i++) {
      expect(arcsAfter[i].open).toBe(arcsBefore[i].open);
      const degBefore = pathStartDeg(arcsBefore[i].d);
      const degAfter = pathStartDeg(arcsAfter[i].d);
      expect(posMod(degAfter - degBefore, 360)).toBeCloseTo(expectedDelta, 2);
    }

    const stored = await page.evaluate(() => window.localStorage.getItem("wmc.utcOffset"));
    expect(stored).toBe("-5");

    // Reload keeps UTC−5
    await page.reload();
    await expect(pill).toHaveText("UTC\u22125:00 22:55:04");
    await expect(quick).toHaveValue("-5");
  }

  // Gear panel also closes on pick, Escape, and outside click
  await page.setViewportSize({ width: 390, height: 844 });
  await page.click("[data-settings-toggle]");
  await expect(page.locator("[data-settings-panel]")).toBeVisible();
  await page.locator("select[data-timezone-picker]").selectOption("+7");
  await assertFaceUncovered(page);
  await expect(page.locator("[data-timezone-quick]")).toHaveValue("+7");

  await page.click("[data-settings-toggle]");
  await expect(page.locator("[data-settings-panel]")).toBeVisible();
  await page.keyboard.press("Escape");
  await assertFaceUncovered(page);

  await page.click("[data-settings-toggle]");
  await expect(page.locator("[data-settings-panel]")).toBeVisible();
  await page.locator(".wmc-title").click();
  await assertFaceUncovered(page);
});

test("IANA city picker switches city -> offset -> city and persists across reload", async ({ page }) => {
  await page.addInitScript((ms: number) => {
    (window as unknown as { __WMC_FIXED_NOW?: number }).__WMC_FIXED_NOW = ms;
  }, FROZEN_MS);

  await page.goto("/");
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();

  const pill = page.locator("[data-time-pill]");
  const quick = page.locator("[data-timezone-quick]");
  const gearPicker = page.locator("select[data-timezone-picker]");

  const groupLabels = await quick.locator("optgroup").evaluateAll((els) =>
    els.map((e) => (e as HTMLOptGroupElement).label)
  );
  expect(groupLabels).toEqual(["Cities", "UTC offsets"]);

  // Pick Bangkok (Asia/Bangkok) -> UTC+7
  await quick.selectOption("Asia/Bangkok");
  await expect(pill).toHaveText("Bangkok UTC+7:00 10:55:04");
  await expect(gearPicker).toHaveValue("Asia/Bangkok");
  expect(await page.evaluate(() => window.localStorage.getItem("wmc.timeZone"))).toBe("Asia/Bangkok");
  expect(await page.evaluate(() => window.localStorage.getItem("wmc.utcOffset"))).toBeNull();

  // Switch to fixed offset -5 -> clears wmc.timeZone
  await quick.selectOption("-5");
  await expect(pill).toHaveText("UTC\u22125:00 22:55:04");
  expect(await page.evaluate(() => window.localStorage.getItem("wmc.timeZone"))).toBeNull();
  expect(await page.evaluate(() => window.localStorage.getItem("wmc.utcOffset"))).toBe("-5");

  // Switch to New York (America/New_York) and reload
  await quick.selectOption("America/New_York");
  await expect(pill).toHaveText("New York UTC\u22125:00 22:55:04");

  await page.reload();
  await expect(quick).toHaveValue("America/New_York");
  await expect(gearPicker).toHaveValue("America/New_York");
  await expect(pill).toHaveText("New York UTC\u22125:00 22:55:04");

  // N5: Etc/UTC city avoids duplicated "UTC UTC"
  await quick.selectOption("Etc/UTC");
  await expect(pill).toHaveText("UTC+0:00 03:55:04");

  // N3: ?offset= URL parameter does not clobber saved wmc.timeZone when toggling theme or mini clocks
  await quick.selectOption("America/New_York");
  await page.goto("/?offset=%2B7");
  await expect(pill).toHaveText("UTC+7:00 10:55:04");
  await page.click("[data-settings-toggle]");
  await page.click('[data-theme="dark"]');
  await page.check('input[data-mini-clock="london"]');
  expect(await page.evaluate(() => window.localStorage.getItem("wmc.timeZone"))).toBe(
    "America/New_York"
  );
  expect(await page.evaluate(() => window.localStorage.getItem("wmc.utcOffset"))).toBeNull();

  // Navigating back to / restores saved New York city + dark theme + London mini clock
  await page.goto("/");
  await expect(pill).toHaveText("New York UTC\u22125:00 22:55:04");
  await expect(page.locator('[data-mini-clock-card="london"]')).toBeVisible();
});

test("Sky palette rendered pixels match open/closed/bezel/background tokens and hand angles in light and dark", async ({
  page,
}) => {
  await page.addInitScript((ms: number) => {
    (window as unknown as { __WMC_FIXED_NOW?: number }).__WMC_FIXED_NOW = ms;
  }, FROZEN_MS);

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/?offset=%2B7&theme=light");

  const face = page.locator(".clock-face").first();
  await expect(face).toBeVisible();
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(
    "rgb(255, 255, 255)"
  );

  await page.locator("[data-centre-mark]").evaluate((el) => {
    (el as SVGElement).style.opacity = "0";
  });
  const lightBuf = await face.screenshot();

  await page.click("[data-settings-toggle]");
  await page.click('[data-theme="dark"]');
  await page.click("[data-settings-toggle]");
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(
    "rgb(11, 18, 32)"
  );

  await page.locator("[data-centre-mark]").evaluate((el) => {
    (el as SVGElement).style.opacity = "0";
  });
  const darkBuf = await face.screenshot();

  const toDataUrl = (buf: Buffer) => `data:image/png;base64,${buf.toString("base64")}`;
  const expectedHourDeg = (360 * (10 + 55 / 60 + 4 / 3600)) / 24;
  const expectedMinuteDeg = (360 * (55 + 4 / 60)) / 60;
  const expectedSecondDeg = (360 * 4) / 60;

  const specMarkets = [
    { id: "wellington", ianaTz: "Pacific/Auckland", openSeconds: 36000, closeSeconds: 60300, ring: [220, 234], open: false },
    { id: "sydney", ianaTz: "Australia/Sydney", openSeconds: 36000, closeSeconds: 57600, ring: [202, 216], open: true },
    { id: "tokyo", ianaTz: "Asia/Tokyo", openSeconds: 32400, closeSeconds: 54000, ring: [111, 126], open: true },
    { id: "singapore", ianaTz: "Asia/Singapore", openSeconds: 32400, closeSeconds: 61200, ring: [164, 180], open: true },
    { id: "shanghai", ianaTz: "Asia/Shanghai", openSeconds: 34200, closeSeconds: 54000, ring: [129, 144], open: true },
    { id: "hongkong", ianaTz: "Asia/Hong_Kong", openSeconds: 34200, closeSeconds: 57600, ring: [147, 162], open: true },
    { id: "mumbai", ianaTz: "Asia/Kolkata", openSeconds: 33300, closeSeconds: 55800, ring: [184, 198], open: true },
    { id: "dubai", ianaTz: "Asia/Dubai", openSeconds: 36000, closeSeconds: 53100, ring: [220, 234], open: false },
    { id: "moscow", ianaTz: "Europe/Moscow", openSeconds: 35400, closeSeconds: 67140, ring: [111, 126], open: false },
    { id: "riyadh", ianaTz: "Asia/Riyadh", openSeconds: 36000, closeSeconds: 55200, ring: [202, 216], open: false },
    { id: "johannesburg", ianaTz: "Africa/Johannesburg", openSeconds: 32400, closeSeconds: 61200, ring: [129, 144], open: false },
    { id: "zurich", ianaTz: "Europe/Zurich", openSeconds: 32400, closeSeconds: 63000, ring: [76, 90], open: false },
    { id: "frankfurt", ianaTz: "Europe/Berlin", openSeconds: 32400, closeSeconds: 63000, ring: [94, 108], open: false },
    { id: "london", ianaTz: "Europe/London", openSeconds: 28800, closeSeconds: 59100, ring: [59, 73], open: false },
    { id: "saopaulo", ianaTz: "America/Sao_Paulo", openSeconds: 36000, closeSeconds: 60900, ring: [220, 234], open: false },
    { id: "newyork", ianaTz: "America/New_York", openSeconds: 34200, closeSeconds: 57600, ring: [164, 180], open: false },
    { id: "toronto", ianaTz: "America/Toronto", openSeconds: 34200, closeSeconds: 57600, ring: [184, 198], open: false },
    { id: "chicago", ianaTz: "America/Chicago", openSeconds: 30600, closeSeconds: 54000, ring: [202, 216], open: false },
  ];

  const arcs = specMarkets.map((m) => {
    const fmt = new Intl.DateTimeFormat("en-US", {
      timeZone: m.ianaTz,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    const parts = Object.fromEntries(fmt.formatToParts(new Date(FROZEN_MS)).map((p) => [p.type, p.value]));
    const wallMs = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour) % 24,
      Number(parts.minute),
      Number(parts.second)
    );
    const offMin = Math.round((wallMs - FROZEN_MS) / 60_000);
    const openUtcSec = posMod(m.openSeconds - offMin * 60, 86400);
    return {
      id: m.id,
      expected: m.open ? "open" : "closed",
      rInner: m.ring[0],
      rOuter: m.ring[1],
      startDeg: (posMod(openUtcSec + 7 * 3600, 86400) / 86400) * 360,
      sweepDeg: ((m.closeSeconds - m.openSeconds) / 86400) * 360,
    };
  });

  const sampled = await page.evaluate(
    async ({ lightSrc, darkSrc, arcList }) => {
      type Img = { w: number; h: number; data: Uint8ClampedArray };
      async function decode(src: string): Promise<Img> {
        const img = new Image();
        await new Promise<void>((res, rej) => {
          img.onload = () => res();
          img.onerror = () => rej(new Error("decode failed"));
          img.src = src;
        });
        const c = document.createElement("canvas");
        c.width = img.width;
        c.height = img.height;
        const ctx = c.getContext("2d")!;
        ctx.drawImage(img, 0, 0);
        return { w: img.width, h: img.height, data: ctx.getImageData(0, 0, img.width, img.height).data };
      }
      function at(img: Img, r: number, deg: number): [number, number, number] {
        const cx = img.w * (303 / 607);
        const cy = img.h * (303 / 607);
        const scale = img.w / 607;
        const rad = (deg * Math.PI) / 180;
        const x = Math.round(cx + scale * r * Math.sin(rad));
        const y = Math.round(cy - scale * r * Math.cos(rad));
        const idx = (y * img.w + x) * 4;
        return [img.data[idx], img.data[idx + 1], img.data[idx + 2]];
      }
      const d3 = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      function sampleArcs(img: Img, openRgb: number[], closedRgb: number[]) {
        const out: Record<string, string> = {};
        for (const a of arcList) {
          let o = 0;
          let c = 0;
          const rMid = (a.rInner + a.rOuter) / 2;
          for (let f = 0.06; f < 0.95; f += 0.04) {
            const deg = a.startDeg + a.sweepDeg * f;
            for (const dr of [-4, -2, 0, 2, 4]) {
              const rgb = at(img, rMid + dr, deg);
              if (d3(rgb, openRgb) <= 28) o++;
              else if (d3(rgb, closedRgb) <= 28) c++;
            }
          }
          out[a.id] = o > c ? "open" : c > o ? "closed" : "unknown";
        }
        return out;
      }
      function scanRay(
        img: Img,
        rStart: number,
        rEnd: number,
        pred: (rgb: [number, number, number]) => boolean,
        exclude: number[] = []
      ) {
        let best = -1;
        let tied: number[] = [];
        for (let deg = 0; deg < 360; deg += 0.25) {
          if (
            exclude.some((ex) => {
              const diff = Math.abs(deg - ex) % 360;
              return Math.min(diff, 360 - diff) < 4.5;
            })
          )
            continue;
          let hits = 0;
          for (let r = rStart; r <= rEnd; r++) {
            if (pred(at(img, r, deg))) hits++;
          }
          if (hits > best) {
            best = hits;
            tied = [deg];
          } else if (hits === best) {
            tied.push(deg);
          }
        }
        return tied.reduce((s, v) => s + v, 0) / tied.length;
      }

      const lImg = await decode(lightSrc);
      const dImg = await decode(darkSrc);

      const isLightMain = ([r, g, b]: [number, number, number]) =>
        Math.hypot(r - 31, g - 58, b - 95) <= 22;
      const isLightSec = ([r, g, b]: [number, number, number]) => b > r + 45 && g > r + 25;
      const isDarkMain = ([r, g, b]: [number, number, number]) => r > 180 && g > 180 && b > 180;
      const isDarkSec = ([r, g, b]: [number, number, number]) => b > r + 45 && g > r + 30;

      const lMin = scanRay(lImg, 236, 243, isLightMain);
      const lSec = scanRay(lImg, 236, 258, isLightSec, [lMin]);
      const lHour = scanRay(lImg, 34, 56, isLightMain, [lMin, lSec]);

      const dMin = scanRay(dImg, 236, 243, isDarkMain);
      const dSec = scanRay(dImg, 236, 258, isDarkSec, [dMin]);
      const dHour = scanRay(dImg, 34, 56, isDarkMain, [dMin, dSec]);

      return {
        lightBezel: at(lImg, 278, 7.5),
        lightBg: at(lImg, 242, 7.5),
        darkBezel: at(dImg, 278, 7.5),
        darkBg: at(dImg, 242, 7.5),
        lightArcs: sampleArcs(lImg, [124, 196, 242], [227, 230, 234]),
        darkArcs: sampleArcs(dImg, [147, 210, 250], [71, 80, 96]),
        lightHands: { hour: lHour, min: lMin, sec: lSec },
        darkHands: { hour: dHour, min: dMin, sec: dSec },
      };
    },
    { lightSrc: toDataUrl(lightBuf), darkSrc: toDataUrl(darkBuf), arcList: arcs }
  );

  const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  expect(dist(sampled.lightBezel, [31, 58, 95])).toBeLessThanOrEqual(15);
  expect(dist(sampled.lightBg, [255, 255, 255])).toBeLessThanOrEqual(15);
  expect(dist(sampled.darkBezel, [15, 30, 51])).toBeLessThanOrEqual(15);
  expect(dist(sampled.darkBg, [11, 18, 32])).toBeLessThanOrEqual(15);

  for (const a of arcs) {
    expect(sampled.lightArcs[a.id], `light arc ${a.id}`).toBe(a.expected);
    expect(sampled.darkArcs[a.id], `dark arc ${a.id}`).toBe(a.expected);
  }

  const angleDiff = (a: number, b: number) => {
    const d = posMod(a - b, 360);
    return Math.min(d, 360 - d);
  };
  expect(angleDiff(sampled.lightHands.hour, expectedHourDeg)).toBeLessThanOrEqual(1);
  expect(angleDiff(sampled.lightHands.min, expectedMinuteDeg)).toBeLessThanOrEqual(1);
  expect(angleDiff(sampled.lightHands.sec, expectedSecondDeg)).toBeLessThanOrEqual(1);
  expect(angleDiff(sampled.darkHands.hour, expectedHourDeg)).toBeLessThanOrEqual(1);
  expect(angleDiff(sampled.darkHands.min, expectedMinuteDeg)).toBeLessThanOrEqual(1);
  expect(angleDiff(sampled.darkHands.sec, expectedSecondDeg)).toBeLessThanOrEqual(1);
});

test("rendered pixels at 1x and 2x DPR keep >= 4.5:1 on both halves of wedge-straddling numerals and >= 3:1 across hand cross-sections", async ({
  browser,
}) => {
  for (const dpr of [1, 2] as const) {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: dpr,
    });
    const page = await context.newPage();

    // 1. Straddling numerals 35 (210°) and 45 (270°) at UTC+7, 2026-12-01T09:00:00Z
    const straddleMs = Date.parse("2026-12-01T09:00:00Z");
    await page.addInitScript((ms: number) => {
      (window as unknown as { __WMC_FIXED_NOW?: number }).__WMC_FIXED_NOW = ms;
    }, straddleMs);

    for (const theme of ["light", "dark"] as const) {
      await page.goto(`/?offset=%2B7&theme=${theme}`);
      const face = page.locator(".clock-face").first();
      await expect(face).toBeVisible();
      const buf = await face.screenshot();
      const dataUrl = `data:image/png;base64,${buf.toString("base64")}`;

      const straddleRatios = await page.evaluate(
        async ({ src, themeName }) => {
          const img = new Image();
          await new Promise<void>((res, rej) => {
            img.onload = () => res();
            img.onerror = () => rej(new Error("decode failed"));
            img.src = src;
          });
          const c = document.createElement("canvas");
          c.width = img.width;
          c.height = img.height;
          const ctx = c.getContext("2d")!;
          ctx.drawImage(img, 0, 0);
          const data = ctx.getImageData(0, 0, c.width, c.height).data;

          const srgbToLin = (v: number) => {
            const s = v / 255;
            return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
          };
          const lum = (rgb: readonly [number, number, number]) =>
            0.2126 * srgbToLin(rgb[0]) + 0.7152 * srgbToLin(rgb[1]) + 0.0722 * srgbToLin(rgb[2]);
          const cr = (a: readonly [number, number, number], b: readonly [number, number, number]) => {
            const la = lum(a);
            const lb = lum(b);
            return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
          };

          const cx = c.width * (303 / 607);
          const cy = c.height * (303 / 607);
          const scale = c.width / 607;

          const groundBg: [number, number, number] =
            themeName === "dark" ? [11, 18, 32] : [255, 255, 255];
          const wedgeBg: [number, number, number] =
            themeName === "dark" ? [252, 211, 77] : [253, 230, 138];

          function bestHalfRatio(edgeDeg: number, side: "before" | "after", bg: [number, number, number]) {
            let best = 1;
            for (let dDeg = 0.2; dDeg <= 1.45; dDeg += 0.1) {
              const deg = side === "before" ? edgeDeg - dDeg : edgeDeg + dDeg;
              const rad = (deg * Math.PI) / 180;
              for (let r = 244.5; r <= 255.5; r += 0.35) {
                const x = Math.round(cx + scale * r * Math.sin(rad));
                const y = Math.round(cy - scale * r * Math.cos(rad));
                const idx = (y * c.width + x) * 4;
                const px: [number, number, number] = [data[idx], data[idx + 1], data[idx + 2]];
                const ratio = cr(px, bg);
                if (ratio > best) best = ratio;
              }
            }
            return best;
          }

          return {
            num35Outside: bestHalfRatio(210, "before", groundBg),
            num35Wedge: bestHalfRatio(210, "after", wedgeBg),
            num45Wedge: bestHalfRatio(270, "before", wedgeBg),
            num45Outside: bestHalfRatio(270, "after", groundBg),
          };
        },
        { src: dataUrl, themeName: theme }
      );

      expect(straddleRatios.num35Outside, `dpr=${dpr} ${theme} 35 outside`).toBeGreaterThanOrEqual(4.5);
      expect(straddleRatios.num35Wedge, `dpr=${dpr} ${theme} 35 wedge`).toBeGreaterThanOrEqual(4.5);
      expect(straddleRatios.num45Wedge, `dpr=${dpr} ${theme} 45 wedge`).toBeGreaterThanOrEqual(4.5);
      expect(straddleRatios.num45Outside, `dpr=${dpr} ${theme} 45 outside`).toBeGreaterThanOrEqual(4.5);
    }

    // 2. Hand cross-sections at 2026-12-01T14:50:50Z (overlap + openArc, incl. light second hand over openArc)
    const handMs = Date.parse("2026-12-01T14:50:50Z");
    const page2 = await context.newPage();
    await page2.addInitScript((ms: number) => {
      (window as unknown as { __WMC_FIXED_NOW?: number }).__WMC_FIXED_NOW = ms;
    }, handMs);

    for (const theme of ["light", "dark"] as const) {
      await page2.goto(`/?offset=%2B7&theme=${theme}`);
      const face2 = page2.locator(".clock-face").first();
      await expect(face2).toBeVisible();
      const buf2 = await face2.screenshot();
      const dataUrl2 = `data:image/png;base64,${buf2.toString("base64")}`;

      const handWorst = await page2.evaluate(
        async ({ src, themeName }) => {
          const img = new Image();
          await new Promise<void>((res, rej) => {
            img.onload = () => res();
            img.onerror = () => rej(new Error("decode failed"));
            img.src = src;
          });
          const c = document.createElement("canvas");
          c.width = img.width;
          c.height = img.height;
          const ctx = c.getContext("2d")!;
          ctx.drawImage(img, 0, 0);
          const data = ctx.getImageData(0, 0, c.width, c.height).data;

          const srgbToLin = (v: number) => {
            const s = v / 255;
            return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
          };
          const lum = (rgb: readonly [number, number, number]) =>
            0.2126 * srgbToLin(rgb[0]) + 0.7152 * srgbToLin(rgb[1]) + 0.0722 * srgbToLin(rgb[2]);
          const cr = (a: readonly [number, number, number], b: readonly [number, number, number]) => {
            const la = lum(a);
            const lb = lum(b);
            return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
          };

          const cx = c.width * (303 / 607);
          const cy = c.height * (303 / 607);
          const scale = c.width / 607;

          // At 2026-12-01T14:50:50Z in UTC+7 (21:50:50):
          // hourDeg = 327.7083°, minuteDeg = 305.0°, secondDeg = 300.0°
          const openArcBg: [number, number, number] =
            themeName === "dark" ? [147, 210, 250] : [124, 196, 242];
          const overlapBg: [number, number, number] =
            themeName === "dark" ? [252, 211, 77] : [253, 230, 138];

          function profilePeakRatio(handDeg: number, rUnits: number, bg: [number, number, number]) {
            const rad = (handDeg * Math.PI) / 180;
            const ux = Math.sin(rad);
            const uy = -Math.cos(rad);
            // Perpendicular unit vector
            const px = -uy;
            const py = ux;
            const baseX = cx + scale * rUnits * ux;
            const baseY = cy + scale * rUnits * uy;
            let peak = 1;
            for (let t = -6; t <= 6; t += 0.25) {
              const x = Math.round(baseX + t * px);
              const y = Math.round(baseY + t * py);
              const idx = (y * c.width + x) * 4;
              const rgb: [number, number, number] = [data[idx], data[idx + 1], data[idx + 2]];
              const ratio = cr(rgb, bg);
              if (ratio > peak) peak = ratio;
            }
            return peak;
          }

          return {
            hourOverWedge: profilePeakRatio(327.708333, 148, overlapBg),
            minuteOverWedge: profilePeakRatio(305, 190, overlapBg),
            secondOverOpenArc: profilePeakRatio(300, 138, openArcBg),
            secondOverWedge: profilePeakRatio(300, 196, overlapBg),
          };
        },
        { src: dataUrl2, themeName: theme }
      );

      expect(handWorst.hourOverWedge, `dpr=${dpr} ${theme} hour/wedge`).toBeGreaterThanOrEqual(3);
      expect(handWorst.minuteOverWedge, `dpr=${dpr} ${theme} minute/wedge`).toBeGreaterThanOrEqual(3);
      expect(handWorst.secondOverOpenArc, `dpr=${dpr} ${theme} second/openArc`).toBeGreaterThanOrEqual(3);
      expect(handWorst.secondOverWedge, `dpr=${dpr} ${theme} second/wedge`).toBeGreaterThanOrEqual(3);
    }

    await context.close();
  }
});
