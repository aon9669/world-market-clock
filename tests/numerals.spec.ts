import { test, expect } from "@playwright/test";
import { handAngles, positiveMod } from "../src/session/angles";
import { OFFSET_TOKENS, parseOffsetToken } from "../src/session/offsets";
import { activeOverlapZones, OVERLAP_WINDOWS_UTC } from "../src/session/overlaps";
import { tokens } from "../src/render/theme";
import { parseHexRgb } from "./helpers";

const INSTANTS = [
  "2026-12-01T01:00:00Z",
  "2026-12-01T09:00:00Z",
  "2026-12-01T14:00:00Z",
  "2026-12-01T19:30:00Z",
  "2026-12-01T20:30:00Z",
  "2026-07-01T19:30:00Z",
] as const;

interface WedgeSpan {
  startDeg: number;
  sweepDeg: number;
  endDeg: number;
}

function mergedActiveWedgeSpans(instantMs: number, offsetMinutes: number): WedgeSpan[] {
  const zones = activeOverlapZones(instantMs);
  const sorted = zones
    .map((z) => ({ ...OVERLAP_WINDOWS_UTC[z] }))
    .sort((a, b) => a.startSeconds - b.startSeconds);
  const merged: Array<{ startSeconds: number; endSeconds: number }> = [];
  for (const win of sorted) {
    const prev = merged[merged.length - 1];
    if (prev && win.startSeconds <= prev.endSeconds) {
      prev.endSeconds = Math.max(prev.endSeconds, win.endSeconds);
    } else {
      merged.push({ ...win });
    }
  }
  return merged.map((win) => {
    const startSec = positiveMod(win.startSeconds + offsetMinutes * 60, 86400);
    const startDeg = (startSec / 86400) * 360;
    const sweepDeg = ((win.endSeconds - win.startSeconds) / 86400) * 360;
    const endDeg = positiveMod(startDeg + sweepDeg, 360);
    return { startDeg, sweepDeg, endDeg };
  });
}

function angularDistDeg(a: number, b: number): number {
  const d = positiveMod(a - b, 360);
  return Math.min(d, 360 - d);
}

test("rendered pixels across all 39 offsets x 6 instants keep >= 4.5:1 and zero wrong-side ink on every wedge-edge minute numeral at 1x and 2x DPR", async ({
  browser,
}) => {
  test.setTimeout(180_000);
  expect(OFFSET_TOKENS).toHaveLength(39);

  const runSummaries: Array<{
    theme: "dark" | "light";
    dpr: 1 | 2;
    faceCount: number;
    numeralCount: number;
    sideCount: number;
    failingSideCount: number;
    failureDetails: string[];
  }> = [];

  for (const dpr of [1, 2] as const) {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: dpr,
    });

    await context.addInitScript(() => {
      const raw = window.sessionStorage.getItem("__wmc_test_fixed_now");
      if (raw !== null) {
        (window as unknown as { __WMC_FIXED_NOW?: number }).__WMC_FIXED_NOW = Number(raw);
      }
    });

    const page = await context.newPage();
    await page.goto("/");

    for (const theme of ["dark", "light"] as const) {
      const t = tokens(theme);
      const groundRgb = parseHexRgb(t.clockGround);
      const wedgeRgb = parseHexRgb(t.overlap);

      let faceCount = 0;
      let numeralCount = 0;
      let sideCount = 0;
      let failingSideCount = 0;
      const failureDetails: string[] = [];

      for (const iso of INSTANTS) {
        const instantMs = Date.parse(iso);
        await page.evaluate((ms: number) => {
          window.sessionStorage.setItem("__wmc_test_fixed_now", String(ms));
        }, instantMs);

        for (const offsetToken of OFFSET_TOKENS) {
          const offsetMinutes = parseOffsetToken(offsetToken);
          const spans = mergedActiveWedgeSpans(instantMs, offsetMinutes);
          const edgeDegs: number[] = [];
          for (const s of spans) {
            edgeDegs.push(s.startDeg, s.endDeg);
          }

          await page.goto(
            `/?offset=${encodeURIComponent(offsetToken)}&theme=${theme}`,
            { waitUntil: "domcontentloaded" }
          );
          faceCount++;

          // Check which minute numerals (05..60) are cut by an active merged wedge edge
          const candidateLabels: string[] = [];
          for (let m = 0; m < 60; m += 5) {
            const deg = (m / 60) * 360;
            const label = m === 0 ? "60" : String(m).padStart(2, "0");
            if (edgeDegs.some((e) => angularDistDeg(deg, e) <= 2.0)) {
              candidateLabels.push(label);
            }
          }

          if (candidateLabels.length === 0) continue;

          const layout = await page.evaluate((labels: string[]) => {
            const svg = document.querySelector<SVGSVGElement>("[data-main-clock]");
            if (!svg) throw new Error("missing [data-main-clock]");
            const sr = svg.getBoundingClientRect();
            const boxes: Array<{
              label: string;
              x: number;
              y: number;
              width: number;
              height: number;
            }> = [];
            for (const label of labels) {
              const els = [...svg.querySelectorAll(`text[data-minute-num="${label}"], [data-minute-num="${label}"]`)];
              if (els.length === 0) continue;
              let left = Infinity;
              let top = Infinity;
              let right = -Infinity;
              let bottom = -Infinity;
              for (const el of els) {
                const r = el.getBoundingClientRect();
                if (r.width === 0 && r.height === 0) continue;
                left = Math.min(left, r.left);
                top = Math.min(top, r.top);
                right = Math.max(right, r.right);
                bottom = Math.max(bottom, r.bottom);
              }
              const x = Math.floor(left);
              const y = Math.floor(top);
              const width = Math.ceil(right) - x;
              const height = Math.ceil(bottom) - y;
              boxes.push({ label, x, y, width, height });
            }
            return {
              faceRect: { left: sr.left, top: sr.top, width: sr.width, height: sr.height },
              boxes,
            };
          }, candidateLabels);

          const hands = handAngles(instantMs, offsetMinutes);
          const shots: Array<{
            label: string;
            x: number;
            y: number;
            width: number;
            height: number;
            dataUrl: string;
          }> = [];
          for (const box of layout.boxes) {
            const buf = await page.screenshot({
              clip: { x: box.x, y: box.y, width: box.width, height: box.height },
            });
            shots.push({
              ...box,
              dataUrl: `data:image/png;base64,${buf.toString("base64")}`,
            });
          }

          const boxResults = await page.evaluate(
            async ({
              shotList,
              faceRect,
              dprVal,
              wedgeSpans,
              edgeAngles,
              groundBg,
              wedgeBg,
              minuteHandDeg,
              secondHandDeg,
            }) => {
              const srgbToLin = (v: number) => {
                const s = v / 255;
                return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
              };
              const lum = (rgb: readonly [number, number, number]) =>
                0.2126 * srgbToLin(rgb[0]) +
                0.7152 * srgbToLin(rgb[1]) +
                0.0722 * srgbToLin(rgb[2]);
              const cr = (
                a: readonly [number, number, number],
                b: readonly [number, number, number]
              ) => {
                const la = lum(a);
                const lb = lum(b);
                return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
              };
              const dist3 = (
                a: readonly [number, number, number],
                b: readonly [number, number, number]
              ) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
              const posMod = (n: number, m: number) => ((n % m) + m) % m;

              function distToSegmentRgb(
                p: readonly [number, number, number],
                a: readonly [number, number, number],
                b: readonly [number, number, number]
              ): number {
                const abx = b[0] - a[0];
                const aby = b[1] - a[1];
                const abz = b[2] - a[2];
                const len2 = abx * abx + aby * aby + abz * abz;
                if (len2 < 1e-6) return dist3(p, a);
                const t = Math.max(
                  0,
                  Math.min(
                    1,
                    ((p[0] - a[0]) * abx + (p[1] - a[1]) * aby + (p[2] - a[2]) * abz) / len2
                  )
                );
                return Math.hypot(
                  p[0] - (a[0] + t * abx),
                  p[1] - (a[1] + t * aby),
                  p[2] - (a[2] + t * abz)
                );
              }

              const scaleFacePerCss = 607 / faceRect.width;
              const scaleDevPxPerFace = (faceRect.width * dprVal) / 607;
              // ~1 device px anti-aliased blend zone along the wedge edge (plus half radial tick stroke on outside)
              const edgeTolDevPx = dprVal === 1 ? 1.15 : 1.35;

              function isCoveredByHand(fx: number, fy: number): boolean {
                for (const [handDeg, maxR, halfWidthFace] of [
                  [minuteHandDeg, 255, 2.6],
                  [secondHandDeg, 261.5, 2.6],
                ] as const) {
                  const rad = (handDeg * Math.PI) / 180;
                  const ux = Math.sin(rad);
                  const uy = -Math.cos(rad);
                  const along = (fx - 303) * ux + (fy - 303) * uy;
                  if (along >= -42 && along <= maxR) {
                    const perp = Math.abs((fx - 303) * -uy + (fy - 303) * ux);
                    if (perp <= halfWidthFace) return true;
                  }
                }
                return false;
              }

              const results: Array<{
                label: string;
                cutByEdge: boolean;
                wedgeSide: { peak: number; wrongInkPx: number; maxWrongDistPx: number; totalPx: number };
                outsideSide: { peak: number; wrongInkPx: number; maxWrongDistPx: number; totalPx: number };
              }> = [];

              for (const shot of shotList) {
                const img = new Image();
                await new Promise<void>((res, rej) => {
                  img.onload = () => res();
                  img.onerror = () => rej(new Error("PNG decode failed"));
                  img.src = shot.dataUrl;
                });
                const c = document.createElement("canvas");
                c.width = img.width;
                c.height = img.height;
                const ctx = c.getContext("2d")!;
                ctx.drawImage(img, 0, 0);
                const data = ctx.getImageData(0, 0, c.width, c.height).data;

                type SamplePx = {
                  rgb: [number, number, number];
                  ratio: number;
                  edgeDistPx: number;
                };
                const wedgePixels: SamplePx[] = [];
                const outsidePixels: SamplePx[] = [];
                let anyInWedge = false;
                let anyOutside = false;

                for (let py = 0; py < c.height; py++) {
                  const pageY = shot.y + (py + 0.5) / dprVal;
                  const fy = (pageY - faceRect.top) * scaleFacePerCss;
                  for (let px = 0; px < c.width; px++) {
                    const pageX = shot.x + (px + 0.5) / dprVal;
                    const fx = (pageX - faceRect.left) * scaleFacePerCss;

                    const dx = fx - 303;
                    const dy = 303 - fy;
                    const r = Math.hypot(dx, dy);
                    const deg = posMod((Math.atan2(dx, dy) * 180) / Math.PI, 360);

                    let inWedge = false;
                    if (r >= 54 && r <= 268) {
                      for (const sp of wedgeSpans) {
                        const rel = posMod(deg - sp.startDeg, 360);
                        if (rel > 0 && rel < sp.sweepDeg) {
                          inWedge = true;
                          break;
                        }
                      }
                    }
                    if (inWedge) anyInWedge = true;
                    else anyOutside = true;

                    // Nearest active wedge boundary ray distance in device pixels
                    let minEdgeDistPx = Infinity;
                    for (const eDeg of edgeAngles) {
                      const eRad = (eDeg * Math.PI) / 180;
                      const ux = Math.sin(eRad);
                      const uy = -Math.cos(eRad);
                      if ((fx - 303) * ux + (fy - 303) * uy > 0) {
                        const nx = Math.cos(eRad);
                        const ny = Math.sin(eRad);
                        const perpFace = Math.abs((fx - 303) * nx + (fy - 303) * ny);
                        const dPx = perpFace * scaleDevPxPerFace;
                        if (dPx < minEdgeDistPx) minEdgeDistPx = dPx;
                      }
                    }

                    if (minEdgeDistPx <= edgeTolDevPx) continue;
                    if (isCoveredByHand(fx, fy)) continue;

                    const idx = (py * c.width + px) * 4;
                    const rgb: [number, number, number] = [
                      data[idx],
                      data[idx + 1],
                      data[idx + 2],
                    ];
                    const bg = inWedge ? wedgeBg : groundBg;
                    const ratio = cr(rgb, bg);
                    if (inWedge) {
                      wedgePixels.push({ rgb, ratio, edgeDistPx: minEdgeDistPx });
                    } else {
                      outsidePixels.push({ rgb, ratio, edgeDistPx: minEdgeDistPx });
                    }
                  }
                }

                function evaluateSide(
                  pixels: SamplePx[],
                  bg: readonly [number, number, number]
                ) {
                  let peak = 1;
                  let bestInk: [number, number, number] = [bg[0], bg[1], bg[2]];
                  for (const p of pixels) {
                    if (p.ratio > peak) {
                      peak = p.ratio;
                      bestInk = p.rgb;
                    }
                  }
                  let wrongInkPx = 0;
                  let maxWrongDistPx = 0;
                  for (const p of pixels) {
                    if (p.ratio >= 4.5) continue;
                    // Ignore pure/near-pure background
                    if (dist3(p.rgb, bg) <= 28) continue;
                    // If the side has valid >= 4.5:1 ink, legitimate AA pixels lie along [bg, bestInk]
                    if (peak >= 4.5 && distToSegmentRgb(p.rgb, bg, bestInk) <= 18) {
                      continue;
                    }
                    wrongInkPx++;
                    if (p.edgeDistPx > maxWrongDistPx) {
                      maxWrongDistPx = p.edgeDistPx;
                    }
                  }
                  return {
                    peak: Number(peak.toFixed(2)),
                    wrongInkPx,
                    maxWrongDistPx: Number(maxWrongDistPx.toFixed(1)),
                    totalPx: pixels.length,
                  };
                }

                results.push({
                  label: shot.label,
                  cutByEdge: anyInWedge && anyOutside,
                  wedgeSide: evaluateSide(wedgePixels, wedgeBg),
                  outsideSide: evaluateSide(outsidePixels, groundBg),
                });
              }

              return results;
            },
            {
              shotList: shots,
              faceRect: layout.faceRect,
              dprVal: dpr,
              wedgeSpans: spans,
              edgeAngles: edgeDegs,
              groundBg: groundRgb,
              wedgeBg: wedgeRgb,
              minuteHandDeg: hands.minuteDeg,
              secondHandDeg: hands.secondDeg,
            }
          );

          for (const res of boxResults) {
            if (!res.cutByEdge) continue;
            numeralCount++;
            for (const [sideName, sideStats] of [
              ["wedge", res.wedgeSide],
              ["outside", res.outsideSide],
            ] as const) {
              sideCount++;
              if (sideStats.peak < 4.5 || sideStats.wrongInkPx > 0) {
                failingSideCount++;
                if (failureDetails.length < 12) {
                  failureDetails.push(
                    `${theme} dpr${dpr} UTC${offsetToken} ${iso} numeral ${res.label} ${sideName}: peak=${sideStats.peak} wrongInkPx=${sideStats.wrongInkPx}/${sideStats.totalPx} maxDist=${sideStats.maxWrongDistPx}px`
                  );
                }
              }
            }
          }
        }
      }

      console.log(
        `EDGE_PIXELS ${theme} dpr${dpr} faces=${faceCount} numerals=${numeralCount} sides=${sideCount} failing=${failingSideCount}`
      );
      runSummaries.push({
        theme,
        dpr,
        faceCount,
        numeralCount,
        sideCount,
        failingSideCount,
        failureDetails,
      });
    }

    await context.close();
  }

  for (const s of runSummaries) {
    expect(s.faceCount).toBe(39 * INSTANTS.length);
    expect(s.numeralCount).toBeGreaterThan(0);
    expect(s.sideCount).toBe(s.numeralCount * 2);
    expect(
      s.failingSideCount,
      `EDGE_PIXELS ${s.theme} dpr${s.dpr} had ${s.failingSideCount} failing sides:\n${s.failureDetails.join("\n")}`
    ).toBe(0);
  }
});
