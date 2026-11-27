import { test, expect } from "@playwright/test";
import { access, readFile } from "node:fs/promises";
import path from "node:path";

const REF = process.env.WMC_REF_DIR || path.join(process.cwd(), "fixtures/ref");
const FROZEN_ISO = "2026-11-27T03:55:04Z";
const FROZEN_MS = Date.parse(FROZEN_ISO);
const DISPLAY_OFFSET_MINUTES = 7 * 60;

// Sky palette tokens (open / closed / overlap / bezel / background)
const SKY_TOKENS = {
  light: {
    openArc: "#7CC4F2",
    closedArc: "#E3E6EA",
    overlap: "#FDE68A",
    bezel: "#1F3A5F",
    background: "#FFFFFF",
    openRgb: [124, 196, 242] as const,
    closedRgb: [227, 230, 234] as const,
    bezelRgb: [31, 58, 95] as const,
    bgRgb: [255, 255, 255] as const,
    hourMinHandRgb: [31, 58, 95] as const,
    secHandRgb: [12, 74, 110] as const,
  },
  dark: {
    openArc: "#93D2FA",
    closedArc: "#475060",
    overlap: "#FCD34D",
    bezel: "#0F1E33",
    background: "#0B1220",
    openRgb: [147, 210, 250] as const,
    closedRgb: [71, 80, 96] as const,
    bezelRgb: [15, 30, 51] as const,
    bgRgb: [11, 18, 32] as const,
    hourMinHandRgb: [248, 250, 252] as const,
    secHandRgb: [56, 189, 248] as const,
  },
} as const;

// Spec §9 B6 expected open/closed sets at 2026-11-27 03:55:04 UTC (10:55:04 UTC+7)
const EXPECTED_OPEN = ["sydney", "tokyo", "singapore", "shanghai", "hongkong", "mumbai"] as const;
const EXPECTED_CLOSED = [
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
] as const;

// Spec §4.2 / §4.4 / §5.2 independent catalogue geometry for pixel sampling
const SPEC_MARKETS: ReadonlyArray<{
  id: string;
  ianaTz: string;
  openSeconds: number;
  closeSeconds: number;
  ring: readonly [number, number];
}> = [
  { id: "wellington", ianaTz: "Pacific/Auckland", openSeconds: 36000, closeSeconds: 60300, ring: [220, 234] },
  { id: "sydney", ianaTz: "Australia/Sydney", openSeconds: 36000, closeSeconds: 57600, ring: [202, 216] },
  { id: "tokyo", ianaTz: "Asia/Tokyo", openSeconds: 32400, closeSeconds: 54000, ring: [111, 126] },
  { id: "singapore", ianaTz: "Asia/Singapore", openSeconds: 32400, closeSeconds: 61200, ring: [164, 180] },
  { id: "shanghai", ianaTz: "Asia/Shanghai", openSeconds: 34200, closeSeconds: 54000, ring: [129, 144] },
  { id: "hongkong", ianaTz: "Asia/Hong_Kong", openSeconds: 34200, closeSeconds: 57600, ring: [147, 162] },
  { id: "mumbai", ianaTz: "Asia/Kolkata", openSeconds: 33300, closeSeconds: 55800, ring: [184, 198] },
  { id: "dubai", ianaTz: "Asia/Dubai", openSeconds: 36000, closeSeconds: 53100, ring: [220, 234] },
  { id: "moscow", ianaTz: "Europe/Moscow", openSeconds: 35400, closeSeconds: 67140, ring: [111, 126] },
  { id: "riyadh", ianaTz: "Asia/Riyadh", openSeconds: 36000, closeSeconds: 55200, ring: [202, 216] },
  { id: "johannesburg", ianaTz: "Africa/Johannesburg", openSeconds: 32400, closeSeconds: 61200, ring: [129, 144] },
  { id: "zurich", ianaTz: "Europe/Zurich", openSeconds: 32400, closeSeconds: 63000, ring: [76, 90] },
  { id: "frankfurt", ianaTz: "Europe/Berlin", openSeconds: 32400, closeSeconds: 63000, ring: [94, 108] },
  { id: "london", ianaTz: "Europe/London", openSeconds: 28800, closeSeconds: 59100, ring: [59, 73] },
  { id: "saopaulo", ianaTz: "America/Sao_Paulo", openSeconds: 36000, closeSeconds: 60900, ring: [220, 234] },
  { id: "newyork", ianaTz: "America/New_York", openSeconds: 34200, closeSeconds: 57600, ring: [164, 180] },
  { id: "toronto", ianaTz: "America/Toronto", openSeconds: 34200, closeSeconds: 57600, ring: [184, 198] },
  { id: "chicago", ianaTz: "America/Chicago", openSeconds: 30600, closeSeconds: 54000, ring: [202, 216] },
];

function posMod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

function angleDiffDeg(a: number, b: number): number {
  const d = posMod(a - b, 360);
  return Math.min(d, 360 - d);
}

function rgbDist(a: readonly [number, number, number], b: readonly [number, number, number]): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

function zoneOffsetMinutesAt(ianaTz: string, instantMs: number): number {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: ianaTz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const parts = Object.fromEntries(fmt.formatToParts(new Date(instantMs)).map((p) => [p.type, p.value]));
  const wallMs = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour) % 24,
    Number(parts.minute),
    Number(parts.second)
  );
  return Math.round((wallMs - instantMs) / 60_000);
}

async function has(name: string): Promise<boolean> {
  try {
    await access(path.join(REF, name));
    return true;
  } catch {
    return false;
  }
}

function parseRotateDeg(transform: string | null): number {
  const m = /rotate\(([-\d.]+)/.exec(transform ?? "");
  return m ? Number(m[1]) : Number.NaN;
}

test("light and dark faces compared to reference fixtures for geometry/states/angles and Sky tokens for colours, plus 390px layout", async ({
  page,
}) => {
  const lightPresent = await has("clock_light_utc7.png");
  const darkPresent = await has("clock_dark_utc7.png");
  const mobilePresent = await has("clock_mobile_utc7.png");
  if (!lightPresent || !darkPresent || !mobilePresent) {
    test.info().annotations.push({
      type: "skip-reason",
      description: "visual check skipped: fixtures not present",
    });
    console.log("visual check skipped: fixtures not present");
    test.skip();
    return;
  }

  const expectedHourDeg = (360 * (10 + 55 / 60 + 4 / 3600)) / 24;
  const expectedMinuteDeg = (360 * (55 + 4 / 60)) / 60;
  const expectedSecondDeg = (360 * 4) / 60;

  const arcSampleGeometry = SPEC_MARKETS.map((m) => {
    const offMin = zoneOffsetMinutesAt(m.ianaTz, FROZEN_MS);
    const openUtcSec = posMod(m.openSeconds - offMin * 60, 86400);
    const startDeg = (posMod(openUtcSec + DISPLAY_OFFSET_MINUTES * 60, 86400) / 86400) * 360;
    const sweepDeg = ((m.closeSeconds - m.openSeconds) / 86400) * 360;
    return {
      id: m.id,
      rInner: m.ring[0],
      rOuter: m.ring[1],
      startDeg,
      sweepDeg,
    };
  });

  await page.addInitScript((ms: number) => {
    (window as unknown as { __WMC_FIXED_NOW?: number }).__WMC_FIXED_NOW = ms;
  }, FROZEN_MS);

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/?offset=%2B7&theme=light");

  const face = page.locator(".clock-face").first();
  await expect(face).toBeVisible();
  await expect(page.locator("[data-time-pill]")).toHaveText("UTC+7:00 10:55:04");

  async function assertDomArcsAndHands(expectedTheme: "light" | "dark") {
    const expectedTokens = SKY_TOKENS[expectedTheme];
    await expect(page.locator('[data-main-clock="true"]')).toHaveAttribute(
      "data-clock-theme",
      expectedTheme
    );

    // Assert all 18 arcs open/closed state and Sky token fill colours
    const domArcs = await page.$$eval("[data-main-clock] [data-market]", (els) =>
      els.map((el) => ({
        id: el.getAttribute("data-market") ?? "",
        open: el.getAttribute("data-open") ?? "",
        fill: el.querySelector("path")?.getAttribute("fill") ?? "",
      }))
    );
    expect(domArcs).toHaveLength(18);

    for (const id of EXPECTED_OPEN) {
      const arc = domArcs.find((a) => a.id === id);
      expect(arc, `${expectedTheme} open market ${id}`).toBeDefined();
      expect(arc!.open, `${expectedTheme} ${id} data-open`).toBe("true");
      expect(arc!.fill.toUpperCase(), `${expectedTheme} ${id} fill`).toBe(expectedTokens.openArc);
    }
    for (const id of EXPECTED_CLOSED) {
      const arc = domArcs.find((a) => a.id === id);
      expect(arc, `${expectedTheme} closed market ${id}`).toBeDefined();
      expect(arc!.open, `${expectedTheme} ${id} data-open`).toBe("false");
      expect(arc!.fill.toUpperCase(), `${expectedTheme} ${id} fill`).toBe(expectedTokens.closedArc);
    }

    // Assert hour, minute, and second hand angles within <= 1 deg
    const hourTransform = await page.locator('[data-hand="hour"]').getAttribute("transform");
    const minuteTransform = await page.locator('[data-hand="minute"]').getAttribute("transform");
    const secondTransform = await page.locator('[data-hand="second"]').getAttribute("transform");

    expect(angleDiffDeg(parseRotateDeg(hourTransform), expectedHourDeg)).toBeLessThanOrEqual(1);
    expect(angleDiffDeg(parseRotateDeg(minuteTransform), expectedMinuteDeg)).toBeLessThanOrEqual(1);
    expect(angleDiffDeg(parseRotateDeg(secondTransform), expectedSecondDeg)).toBeLessThanOrEqual(1);
  }

  // C3 (Light): DOM assertions + mask centre name + screenshot
  await assertDomArcsAndHands("light");
  const bodyBgLight = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bodyBgLight).toBe("rgb(255, 255, 255)");

  await page.locator("[data-centre-mark]").evaluate((el) => {
    (el as SVGElement).style.opacity = "0";
  });
  const maskedLight = await face.screenshot();
  expect(maskedLight.byteLength).toBeGreaterThan(1000);

  // C9: 390px mobile viewport layout check (with settings panel closed)
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(face).toBeVisible();
  const faceBox = await face.boundingBox();
  expect(faceBox).not.toBeNull();
  expect(faceBox!.x).toBeGreaterThanOrEqual(-1);
  expect(faceBox!.x + faceBox!.width).toBeLessThanOrEqual(390 + 1);

  const pill = page.locator("[data-time-pill]");
  await expect(pill).toBeVisible();
  const pillBox = await pill.boundingBox();
  expect(pillBox).not.toBeNull();
  expect(pillBox!.x).toBeGreaterThanOrEqual(0);
  expect(pillBox!.x + pillBox!.width).toBeLessThanOrEqual(390);

  const gearBox = await page.locator("[data-settings-toggle]").boundingBox();
  expect(gearBox).not.toBeNull();
  expect(gearBox!.x).toBeGreaterThanOrEqual(0);
  expect(gearBox!.x + gearBox!.width).toBeLessThanOrEqual(390);

  const scrollWidth = await page.evaluate(() => document.scrollingElement?.scrollWidth ?? 0);
  expect(scrollWidth).toBeLessThanOrEqual(390);
  const pillFontPx = await pill.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(pillFontPx).toBeGreaterThanOrEqual(11);
  const mobileShot = await page.screenshot();

  // C4 (Dark): open gear panel, switch to dark, close gear panel, assert all 18 arcs & hands, mask & screenshot
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.click("[data-settings-toggle]");
  await page.click('[data-theme="dark"]');
  await page.click("[data-settings-toggle]");
  await assertDomArcsAndHands("dark");

  const bodyBgDark = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bodyBgDark).toBe("rgb(11, 18, 32)");

  await page.locator("[data-centre-mark]").evaluate((el) => {
    (el as SVGElement).style.opacity = "0";
  });
  const maskedDark = await face.screenshot();
  expect(maskedDark.byteLength).toBeGreaterThan(1000);

  // Load reference screenshots and attach artifacts
  const [refLightBuf, refDarkBuf, refMobileBuf] = await Promise.all([
    readFile(path.join(REF, "clock_light_utc7.png")),
    readFile(path.join(REF, "clock_dark_utc7.png")),
    readFile(path.join(REF, "clock_mobile_utc7.png")),
  ]);

  await test.info().attach("clock-light-masked", { body: maskedLight, contentType: "image/png" });
  await test.info().attach("ref-clock-light", { body: refLightBuf, contentType: "image/png" });
  await test.info().attach("clock-dark-masked", { body: maskedDark, contentType: "image/png" });
  await test.info().attach("ref-clock-dark", { body: refDarkBuf, contentType: "image/png" });
  await test.info().attach("clock-mobile-390", { body: mobileShot, contentType: "image/png" });

  const toDataUrl = (buf: Buffer) => `data:image/png;base64,${buf.toString("base64")}`;

  // Pixel-sampled visual comparison: geometry/open-closed/angles vs reference fixtures, colours vs Sky tokens
  const pixelAnalysis = await page.evaluate(
    async ({ images, arcs, sky }) => {
      type ImgData = { w: number; h: number; data: Uint8ClampedArray };

      async function decodePng(src: string): Promise<ImgData> {
        const img = new Image();
        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve();
          img.onerror = () => reject(new Error("Failed to decode PNG"));
          img.src = src;
        });
        const canvas = document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(img, 0, 0);
        return {
          w: img.width,
          h: img.height,
          data: ctx.getImageData(0, 0, img.width, img.height).data,
        };
      }

      function rgbAt(img: ImgData, x: number, y: number): [number, number, number] {
        const xi = Math.round(x);
        const yi = Math.round(y);
        if (xi < 0 || yi < 0 || xi >= img.w || yi >= img.h) return [0, 0, 0];
        const idx = (yi * img.w + xi) * 4;
        return [img.data[idx], img.data[idx + 1], img.data[idx + 2]];
      }

      function dist(a: readonly [number, number, number], b: readonly [number, number, number]): number {
        return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      }

      function locateRefDial(img: ImgData) {
        const darkCols: number[] = [];
        for (let x = 0; x < img.w; x++) {
          let darkCount = 0;
          for (let y = 0; y < img.h; y++) {
            const [r, g, b] = rgbAt(img, x, y);
            if (r + g + b < 200) darkCount++;
          }
          if (darkCount > 20) darkCols.push(x);
        }
        const xMin = darkCols[0];
        const xMax = darkCols[darkCols.length - 1];
        const diameter = xMax - xMin + 1;
        let yMin = 0;
        for (let y = 0; y < img.h; y++) {
          let darkCount = 0;
          for (let x = xMin; x <= xMax; x++) {
            const [r, g, b] = rgbAt(img, x, y);
            if (r + g + b < 200) darkCount++;
          }
          if (darkCount > 20) {
            yMin = y;
            break;
          }
        }
        return {
          cx: (xMin + xMax) / 2,
          cy: yMin + diameter / 2,
          diameter,
          scale: diameter / 608,
        };
      }

      function locateOurDial(img: ImgData) {
        return {
          cx: img.w * (303 / 607),
          cy: img.h * (303 / 607),
          diameter: img.w,
          scale: img.w / 607,
        };
      }

      function dialPoint(
        dial: { cx: number; cy: number; scale: number },
        rUnits: number,
        deg: number
      ): [number, number] {
        const rad = (deg * Math.PI) / 180;
        return [
          dial.cx + dial.scale * rUnits * Math.sin(rad),
          dial.cy - dial.scale * rUnits * Math.cos(rad),
        ];
      }

      function classifyRefArcPixel([r, g, b]: [number, number, number]): "open" | "closed" | null {
        if (r > 200 && g > 90 && g < 175 && b < 90) return "open";
        if (Math.abs(r - g) < 22 && Math.abs(g - b) < 22 && r >= 60 && r <= 215) return "closed";
        return null;
      }

      function sampleArcStates(
        img: ImgData,
        dial: { cx: number; cy: number; scale: number },
        classify: (rgb: [number, number, number]) => "open" | "closed" | null
      ): Record<string, "open" | "closed" | "unknown"> {
        const states: Record<string, "open" | "closed" | "unknown"> = {};
        for (const arc of arcs) {
          let openVotes = 0;
          let closedVotes = 0;
          const rMid = (arc.rInner + arc.rOuter) / 2;
          for (let frac = 0.06; frac < 0.95; frac += 0.04) {
            const deg = arc.startDeg + arc.sweepDeg * frac;
            for (const dr of [-4, -2, 0, 2, 4]) {
              const cls = classify(rgbAt(img, ...dialPoint(dial, rMid + dr, deg)));
              if (cls === "open") openVotes++;
              else if (cls === "closed") closedVotes++;
            }
          }
          states[arc.id] =
            openVotes > closedVotes ? "open" : closedVotes > openVotes ? "closed" : "unknown";
        }
        return states;
      }

      function scanRayAngle(
        img: ImgData,
        dial: { cx: number; cy: number; scale: number },
        rStart: number,
        rEnd: number,
        predicate: (rgb: [number, number, number]) => boolean,
        excludeAngles: number[] = []
      ): number {
        let bestHits = -1;
        let tiedAngles: number[] = [];
        for (let deg = 0; deg < 360; deg += 0.25) {
          if (
            excludeAngles.some((ex) => {
              const d = Math.abs(deg - ex) % 360;
              return Math.min(d, 360 - d) < 4.5;
            })
          ) {
            continue;
          }
          let hits = 0;
          for (let r = rStart; r <= rEnd; r += 1) {
            if (predicate(rgbAt(img, ...dialPoint(dial, r, deg)))) hits++;
          }
          if (hits > bestHits) {
            bestHits = hits;
            tiedAngles = [deg];
          } else if (hits === bestHits) {
            tiedAngles.push(deg);
          }
        }
        return tiedAngles.reduce((acc, a) => acc + a, 0) / tiedAngles.length;
      }

      const isRefNavyHand = ([r, g, b]: [number, number, number]) =>
        b > r + 25 && r < 95 && g < 115 && b < 145;

      const oursLightImg = await decodePng(images.oursLight);
      const refLightImg = await decodePng(images.refLight);
      const oursDarkImg = await decodePng(images.oursDark);
      const refDarkImg = await decodePng(images.refDark);
      const refMobileImg = await decodePng(images.refMobile);

      const oursLightDial = locateOurDial(oursLightImg);
      const refLightDial = locateRefDial(refLightImg);
      const oursDarkDial = locateOurDial(oursDarkImg);
      const refDarkDial = locateRefDial(refDarkImg);
      const refMobileDial = locateRefDial(refMobileImg);

      const classifySkyLight = (rgb: [number, number, number]): "open" | "closed" | null => {
        if (dist(rgb, sky.light.openRgb) <= 28) return "open";
        if (dist(rgb, sky.light.closedRgb) <= 28) return "closed";
        return null;
      };
      const classifySkyDark = (rgb: [number, number, number]): "open" | "closed" | null => {
        if (dist(rgb, sky.dark.openRgb) <= 28) return "open";
        if (dist(rgb, sky.dark.closedRgb) <= 28) return "closed";
        return null;
      };

      const isSkyLightMainHand = ([r, g, b]: [number, number, number]) =>
        Math.hypot(r - 31, g - 58, b - 95) <= 22;
      const isSkyLightSecHand = ([r, g, b]: [number, number, number]) =>
        b > r + 45 && g > r + 25;
      const isSkyDarkMainHand = ([r, g, b]: [number, number, number]) =>
        r > 180 && g > 180 && b > 180;
      const isSkyDarkSecHand = ([r, g, b]: [number, number, number]) =>
        b > r + 45 && g > r + 30;

      const oursLightMinDeg = scanRayAngle(oursLightImg, oursLightDial, 236, 243, isSkyLightMainHand);
      const oursLightSecDeg = scanRayAngle(oursLightImg, oursLightDial, 236, 258, isSkyLightSecHand, [
        oursLightMinDeg,
      ]);
      const oursLightHourDeg = scanRayAngle(oursLightImg, oursLightDial, 34, 56, isSkyLightMainHand, [
        oursLightMinDeg,
        oursLightSecDeg,
      ]);

      const refLightMinDeg = scanRayAngle(refLightImg, refLightDial, 195, 240, isRefNavyHand);
      const refLightHourDeg = scanRayAngle(refLightImg, refLightDial, 70, 160, isRefNavyHand, [
        refLightMinDeg,
      ]);

      const oursDarkMinDeg = scanRayAngle(oursDarkImg, oursDarkDial, 236, 243, isSkyDarkMainHand);
      const oursDarkSecDeg = scanRayAngle(oursDarkImg, oursDarkDial, 236, 258, isSkyDarkSecHand, [
        oursDarkMinDeg,
      ]);
      const oursDarkHourDeg = scanRayAngle(oursDarkImg, oursDarkDial, 34, 56, isSkyDarkMainHand, [
        oursDarkMinDeg,
        oursDarkSecDeg,
      ]);

      // Sample bezel (r=278, deg=7.5 between numerals) and ground (r=242, deg=7.5 between ticks)
      const oursLightBezelRgb = rgbAt(oursLightImg, ...dialPoint(oursLightDial, 278, 7.5));
      const oursDarkBezelRgb = rgbAt(oursDarkImg, ...dialPoint(oursDarkDial, 278, 7.5));
      const oursLightGroundRgb = rgbAt(oursLightImg, ...dialPoint(oursLightDial, 242, 7.5));
      const oursDarkGroundRgb = rgbAt(oursDarkImg, ...dialPoint(oursDarkDial, 242, 7.5));

      return {
        oursLightArcs: sampleArcStates(oursLightImg, oursLightDial, classifySkyLight),
        refLightArcs: sampleArcStates(refLightImg, refLightDial, classifyRefArcPixel),
        oursDarkArcs: sampleArcStates(oursDarkImg, oursDarkDial, classifySkyDark),
        refDarkArcs: sampleArcStates(refDarkImg, refDarkDial, classifyRefArcPixel),
        oursLightHands: {
          hourDeg: oursLightHourDeg,
          minuteDeg: oursLightMinDeg,
          secondDeg: oursLightSecDeg,
        },
        refLightHands: {
          hourDeg: refLightHourDeg,
          minuteDeg: refLightMinDeg,
        },
        oursDarkHands: {
          hourDeg: oursDarkHourDeg,
          minuteDeg: oursDarkMinDeg,
          secondDeg: oursDarkSecDeg,
        },
        bezelAndGround: {
          oursLightBezelRgb,
          oursDarkBezelRgb,
          oursLightGroundRgb,
          oursDarkGroundRgb,
        },
        mobileRefDiameter: refMobileDial.diameter,
        mobileRefWidth: refMobileImg.w,
      };
    },
    {
      images: {
        oursLight: toDataUrl(maskedLight),
        refLight: toDataUrl(refLightBuf),
        oursDark: toDataUrl(maskedDark),
        refDark: toDataUrl(refDarkBuf),
        refMobile: toDataUrl(refMobileBuf),
      },
      arcs: arcSampleGeometry,
      sky: SKY_TOKENS,
    }
  );

  // Verify bezel & ground rendered pixels match Sky tokens
  expect(rgbDist(pixelAnalysis.bezelAndGround.oursLightBezelRgb, SKY_TOKENS.light.bezelRgb)).toBeLessThanOrEqual(15);
  expect(rgbDist(pixelAnalysis.bezelAndGround.oursDarkBezelRgb, SKY_TOKENS.dark.bezelRgb)).toBeLessThanOrEqual(15);
  expect(rgbDist(pixelAnalysis.bezelAndGround.oursLightGroundRgb, SKY_TOKENS.light.bgRgb)).toBeLessThanOrEqual(15);
  expect(rgbDist(pixelAnalysis.bezelAndGround.oursDarkGroundRgb, SKY_TOKENS.dark.bgRgb)).toBeLessThanOrEqual(15);

  // Verify all 18 pixel-sampled rings match Sky open/closed tokens AND match reference open/closed state (with Wellington B6 rule)
  for (const m of SPEC_MARKETS) {
    const expectedState = (EXPECTED_OPEN as readonly string[]).includes(m.id) ? "open" : "closed";
    expect(pixelAnalysis.oursLightArcs[m.id], `light Sky pixel arc ${m.id}`).toBe(expectedState);
    expect(pixelAnalysis.oursDarkArcs[m.id], `dark Sky pixel arc ${m.id}`).toBe(expectedState);
    if (m.id !== "wellington") {
      expect(pixelAnalysis.oursLightArcs[m.id], `light vs ref ${m.id}`).toBe(
        pixelAnalysis.refLightArcs[m.id]
      );
      expect(pixelAnalysis.oursDarkArcs[m.id], `dark vs ref ${m.id}`).toBe(
        pixelAnalysis.refDarkArcs[m.id]
      );
    }
  }

  // Verify pixel-sampled hand angles in light & dark within <= 1 deg of spec and reference
  expect(angleDiffDeg(pixelAnalysis.oursLightHands.hourDeg, expectedHourDeg)).toBeLessThanOrEqual(1);
  expect(angleDiffDeg(pixelAnalysis.oursLightHands.minuteDeg, expectedMinuteDeg)).toBeLessThanOrEqual(1);
  expect(angleDiffDeg(pixelAnalysis.oursLightHands.secondDeg, expectedSecondDeg)).toBeLessThanOrEqual(1);
  expect(
    angleDiffDeg(pixelAnalysis.oursLightHands.hourDeg, pixelAnalysis.refLightHands.hourDeg)
  ).toBeLessThanOrEqual(1);
  expect(
    angleDiffDeg(pixelAnalysis.oursLightHands.minuteDeg, pixelAnalysis.refLightHands.minuteDeg)
  ).toBeLessThanOrEqual(1);

  expect(angleDiffDeg(pixelAnalysis.oursDarkHands.hourDeg, expectedHourDeg)).toBeLessThanOrEqual(1);
  expect(angleDiffDeg(pixelAnalysis.oursDarkHands.minuteDeg, expectedMinuteDeg)).toBeLessThanOrEqual(1);
  expect(angleDiffDeg(pixelAnalysis.oursDarkHands.secondDeg, expectedSecondDeg)).toBeLessThanOrEqual(1);

  // Reference mobile screenshot sanity: unclipped dial occupies most of mobile width, matching our 390px layout
  expect(pixelAnalysis.mobileRefDiameter).toBeGreaterThan(pixelAnalysis.mobileRefWidth * 0.75);
  expect(pixelAnalysis.mobileRefDiameter).toBeLessThanOrEqual(pixelAnalysis.mobileRefWidth);
});
