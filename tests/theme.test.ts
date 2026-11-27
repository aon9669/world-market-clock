import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { renderClockFace } from "../src/render/ClockFace";
import { renderMiniClock } from "../src/render/MiniClock";
import { tokens } from "../src/render/theme";
import { positiveMod } from "../src/session/angles";
import { defaultHolidays } from "../src/session/holidayProvider";
import { MARKETS, marketById } from "../src/session/markets";
import { OFFSET_TOKENS, parseOffsetToken } from "../src/session/offsets";
import { activeOverlapZones, OVERLAP_WINDOWS_UTC } from "../src/session/overlaps";
import {
  contrastRatio,
  FROZEN_DISPLAY_OFFSET_MINUTES,
  FROZEN_UTC_MS,
  relativeLuminance,
  utcMs,
} from "./helpers";

function collectFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) {
      out.push(...collectFiles(full));
    } else {
      out.push(full);
    }
  }
  return out;
}

function buildLegacyHexFragments(): string[] {
  return [
    ["F88", "000"].join(""),
    ["B0B", "0B0"].join(""),
    ["B0D", "8C8"].join(""),
    ["283", "038"].join(""),
  ];
}

describe("Sky palette theme tokens and WCAG AA contrast", () => {
  it("uses exact Sky palette tokens in light and dark themes", () => {
    const l = tokens("light");
    const d = tokens("dark");

    // Light Sky tokens: open / closed / overlap / bezel / background + strengthened secondHand
    expect(l.openArc).toBe("#7CC4F2");
    expect(l.closedArc).toBe("#E3E6EA");
    expect(l.overlap).toBe("#FDE68A");
    expect(l.bezel).toBe("#1F3A5F");
    expect(l.pageBg).toBe("#FFFFFF");
    expect(l.clockGround).toBe("#FFFFFF");
    expect(l.secondHand).toBe("#0C4A6E");

    // Dark Sky tokens: open / closed / overlap / bezel / background
    expect(d.openArc).toBe("#93D2FA");
    expect(d.closedArc).toBe("#475060");
    expect(d.overlap).toBe("#FCD34D");
    expect(d.bezel).toBe("#0F1E33");
    expect(d.pageBg).toBe("#0B1220");
    expect(d.clockGround).toBe("#0B1220");
  });

  it("removes the original four palette hexes from every tracked file in the repository", () => {
    const forbiddenBare = buildLegacyHexFragments();
    const grepRes = spawnSync("git", ["grep", "-n", "-i", "-E", forbiddenBare.join("|")], {
      encoding: "utf8",
    });
    expect(grepRes.stdout.trim(), `Tracked files still contain legacy hexes:\n${grepRes.stdout}`).toBe(
      ""
    );
    expect(grepRes.status).toBe(1);
  });

  it("computes WCAG relative luminance accurately and meets >= 4.5:1 text and >= 3:1 hand/tick contrast across every surface in both themes", () => {
    expect(relativeLuminance("#000000")).toBeCloseTo(0, 6);
    expect(relativeLuminance("#FFFFFF")).toBeCloseTo(1, 6);
    expect(contrastRatio("#FFFFFF", "#000000")).toBeCloseTo(21, 5);

    for (const themeName of ["light", "dark"] as const) {
      const t = tokens(themeName);
      const listSurfaceBg = themeName === "dark" ? t.bezel : t.pageBg;

      // Text >= 4.5:1 against every surface each text element sits on
      expect(contrastRatio(t.pillText, t.pillBg), `${themeName} pill text vs pill bg`).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(t.openArcLabel, t.openArc),
        `${themeName} open arc label vs open arc fill`
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(t.closedArcLabel, t.closedArc),
        `${themeName} closed arc label vs closed arc fill`
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(t.bezelNumeral, t.bezel),
        `${themeName} bezel numerals vs bezel`
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(t.minuteNumeral, t.clockGround),
        `${themeName} minute numerals (non-wedge) vs clock ground`
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(t.minuteNumeral, t.grayDisc),
        `${themeName} minute numerals (non-wedge) vs inner disc`
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(t.wedgeNumeral, t.overlap),
        `${themeName} minute numerals (in wedge) vs overlap wedge`
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(t.centreText, t.clockGround),
        `${themeName} centre text vs clock ground`
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(t.centreText, t.grayDisc),
        `${themeName} centre text vs inner disc`
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(t.chromeText, t.pageBg),
        `${themeName} page/mini-caption text vs page bg`
      ).toBeGreaterThanOrEqual(4.5);
      for (const surface of [t.pageBg, listSurfaceBg]) {
        expect(
          contrastRatio(t.listOpenText, surface),
          `${themeName} market list open text vs ${surface}`
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          contrastRatio(t.listClosedText, surface),
          `${themeName} market list closed text vs ${surface}`
        ).toBeGreaterThanOrEqual(4.5);
      }

      // Ticks >= 3:1 against every exposed surface (clockGround, grayDisc, and overlap wedge)
      for (const surface of [t.clockGround, t.grayDisc]) {
        expect(
          contrastRatio(t.tick, surface),
          `${themeName} non-wedge ticks vs ${surface}`
        ).toBeGreaterThanOrEqual(3);
      }
      expect(
        contrastRatio(t.wedgeTick, t.overlap),
        `${themeName} wedge ticks vs overlap wedge`
      ).toBeGreaterThanOrEqual(3);
      // Boundary tick safety: t.tick itself also meets >= 3:1 against overlap wedge
      expect(
        contrastRatio(t.tick, t.overlap),
        `${themeName} boundary tick vs overlap wedge`
      ).toBeGreaterThanOrEqual(3);

      // Hands >= 3:1: in light theme, solid fills cross all 5 face surfaces (ground, disc, wedge, openArc, closedArc)
      if (themeName === "light") {
        for (const surface of [t.clockGround, t.grayDisc, t.overlap, t.openArc, t.closedArc]) {
          expect(
            contrastRatio(t.hourMinuteHand, surface),
            `light hour/minute hand vs ${surface}`
          ).toBeGreaterThanOrEqual(3);
          expect(
            contrastRatio(t.secondHand, surface),
            `light second hand vs ${surface}`
          ).toBeGreaterThanOrEqual(4.8);
        }
      } else {
        for (const surface of [t.clockGround, t.grayDisc, t.closedArc]) {
          expect(
            contrastRatio(t.hourMinuteHand, surface),
            `dark hour/minute hand fill vs ${surface}`
          ).toBeGreaterThanOrEqual(3);
          expect(
            contrastRatio(t.secondHand, surface),
            `dark second hand fill vs ${surface}`
          ).toBeGreaterThanOrEqual(3);
        }
      }

      // Also verify rendered SVG elements use those accessible fills/strokes
      const svg = renderClockFace({
        instantMs: FROZEN_UTC_MS,
        displayOffsetMinutes: FROZEN_DISPLAY_OFFSET_MINUTES,
        theme: themeName,
        holidays: defaultHolidays,
        markets: MARKETS,
      });
      const openLabelFill = svg.querySelector('[data-market="tokyo"] text')?.getAttribute("fill") ?? "";
      const closedLabelFill = svg.querySelector('[data-market="wellington"] text')?.getAttribute("fill") ?? "";
      expect(contrastRatio(openLabelFill, t.openArc)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(closedLabelFill, t.closedArc)).toBeGreaterThanOrEqual(4.5);

      const bezelNumFill = svg.querySelector("[data-hour-num]")?.getAttribute("fill") ?? "";
      expect(contrastRatio(bezelNumFill, t.bezel)).toBeGreaterThanOrEqual(4.5);

      if (themeName === "light") {
        const lightSecLine = svg.querySelector('[data-hand="second"] line');
        expect(lightSecLine).not.toBeNull();
        expect(lightSecLine!.getAttribute("stroke")?.toUpperCase()).toBe("#0C4A6E");
        expect(Number(lightSecLine!.getAttribute("stroke-width"))).toBeGreaterThanOrEqual(1.9);
      }

      const tickLines = [...svg.querySelectorAll('[data-layer="ticks"] line')];
      expect(tickLines.length).toBeGreaterThan(0);
      for (const line of tickLines) {
        const stroke = line.getAttribute("stroke") ?? "";
        expect(contrastRatio(stroke, t.clockGround)).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it("keeps minute numerals (>= 4.5:1) and ticks (>= 3:1) AA-compliant inside and across active overlap-wedge edges in both themes", () => {
    const resolveClip = (svg: SVGSVGElement, el: Element): SVGClipPathElement | null => {
      const holder = el.closest("[clip-path]");
      if (!holder) return null;
      expect(holder.hasAttribute("transform")).toBe(false);
      const attr = holder.getAttribute("clip-path") ?? "";
      const m = /^url\(#([^)]+)\)$/.exec(attr);
      if (!m) return null;
      return svg.querySelector(`defs clipPath[id="${m[1]}"]`);
    };

    const overlapInstant = utcMs("2026-12-01T14:00:00Z"); // Zone 3: 12:30–17:00 UTC
    const zone2Instant = utcMs("2026-12-01T09:00:00Z"); // Zone 2: 07:00–11:00 UTC (14:00–18:00 at UTC+7 -> 210°..270°, numerals 35 & 45)
    const posMod = (n: number, m: number) => ((n % m) + m) % m;
    const pointPolar = (x: number, y: number) => {
      const dx = x - 303;
      const dy = 303 - y;
      return {
        r: Math.hypot(dx, dy),
        deg: posMod((Math.atan2(dx, dy) * 180) / Math.PI, 360),
      };
    };

    // Unique deterministic clipPath ids across multiple faces
    const faceA = renderClockFace({
      instantMs: zone2Instant,
      displayOffsetMinutes: 7 * 60,
      theme: "dark",
      holidays: defaultHolidays,
      markets: MARKETS,
    });
    const faceB = renderClockFace({
      instantMs: zone2Instant,
      displayOffsetMinutes: 7 * 60,
      theme: "dark",
      holidays: defaultHolidays,
      markets: MARKETS,
    });
    const idsA = [...faceA.querySelectorAll("defs clipPath")].map((c) => c.id);
    const idsB = [...faceB.querySelectorAll("defs clipPath")].map((c) => c.id);
    expect(idsA.length).toBeGreaterThanOrEqual(2);
    expect(idsB.length).toBeGreaterThanOrEqual(2);
    for (const id of idsA) {
      expect(idsB).not.toContain(id);
    }

    for (const themeName of ["light", "dark"] as const) {
      const t = tokens(themeName);

      // Explicit straddle check at UTC+7 2026-12-01 09:00Z: wedge edges run right through numerals 35 (210°) and 45 (270°)
      const svgZone2 = renderClockFace({
        instantMs: zone2Instant,
        displayOffsetMinutes: 7 * 60,
        theme: themeName,
        holidays: defaultHolidays,
        markets: MARKETS,
      });
      expect(svgZone2.querySelectorAll("[clip-path][transform]")).toHaveLength(0);

      for (const straddleLabel of ["35", "45"]) {
        const wedgeCopy = svgZone2.querySelector(
          `text[data-minute-num="${straddleLabel}"][data-numeral-part="wedge"], g[data-numeral-part="wedge"] > text[data-minute-num="${straddleLabel}"]`
        );
        const outsideCopy = svgZone2.querySelector(
          `text[data-minute-num="${straddleLabel}"][data-numeral-part="outside"], g[data-numeral-part="outside"] > text[data-minute-num="${straddleLabel}"]`
        );
        expect(wedgeCopy, `${themeName} numeral ${straddleLabel} wedge copy`).not.toBeNull();
        expect(outsideCopy, `${themeName} numeral ${straddleLabel} outside copy`).not.toBeNull();
        expect(wedgeCopy!.hasAttribute("clip-path")).toBe(false);
        expect(outsideCopy!.hasAttribute("clip-path")).toBe(false);
        expect(wedgeCopy!.getAttribute("transform")).toMatch(/^rotate\(/);
        expect(outsideCopy!.getAttribute("transform")).toMatch(/^rotate\(/);

        expect(
          contrastRatio(wedgeCopy!.getAttribute("fill") ?? "", t.overlap),
          `${themeName} numeral ${straddleLabel} wedge half vs overlap`
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          contrastRatio(outsideCopy!.getAttribute("fill") ?? "", t.clockGround),
          `${themeName} numeral ${straddleLabel} outside half vs ground`
        ).toBeGreaterThanOrEqual(4.5);

        const wClip = resolveClip(svgZone2, wedgeCopy!);
        const oClip = resolveClip(svgZone2, outsideCopy!);
        expect(wClip, `${themeName} numeral ${straddleLabel} wedge clipPath`).not.toBeNull();
        expect(oClip, `${themeName} numeral ${straddleLabel} outside clipPath`).not.toBeNull();
        expect(wClip!.id).not.toBe(oClip!.id);
      }

      // Straddling minute ticks (35, 45) and straddling radial hour lines (14, 18) at 210° and 270°
      for (const mTick of ["35", "45"]) {
        const wTick = svgZone2.querySelector(`[data-minute-tick="${mTick}"][data-tick-part="wedge"]`);
        const oTick = svgZone2.querySelector(`[data-minute-tick="${mTick}"][data-tick-part="outside"]`);
        expect(wTick, `${themeName} minute tick ${mTick} wedge part`).not.toBeNull();
        expect(oTick, `${themeName} minute tick ${mTick} outside part`).not.toBeNull();
        expect(contrastRatio(wTick!.getAttribute("stroke") ?? "", t.overlap)).toBeGreaterThanOrEqual(3);
        expect(contrastRatio(oTick!.getAttribute("stroke") ?? "", t.clockGround)).toBeGreaterThanOrEqual(3);
        expect(resolveClip(svgZone2, wTick!)).not.toBeNull();
        expect(resolveClip(svgZone2, oTick!)).not.toBeNull();
      }
      for (const hLine of ["14", "18"]) {
        const wLine = svgZone2.querySelector(`[data-hour-line="${hLine}"][data-tick-part="wedge"]`);
        const oLine = svgZone2.querySelector(`[data-hour-line="${hLine}"][data-tick-part="outside"]`);
        expect(wLine, `${themeName} hour line ${hLine} wedge part`).not.toBeNull();
        expect(oLine, `${themeName} hour line ${hLine} outside part`).not.toBeNull();
        expect(contrastRatio(wLine!.getAttribute("stroke") ?? "", t.overlap)).toBeGreaterThanOrEqual(3);
        expect(contrastRatio(oLine!.getAttribute("stroke") ?? "", t.clockGround)).toBeGreaterThanOrEqual(3);
        expect(contrastRatio(oLine!.getAttribute("stroke") ?? "", t.grayDisc)).toBeGreaterThanOrEqual(3);
        expect(resolveClip(svgZone2, wLine!)).not.toBeNull();
        expect(resolveClip(svgZone2, oLine!)).not.toBeNull();
      }

      for (const offsetMinutes of [7 * 60, 0, -5 * 60]) {
        const svg = renderClockFace({
          instantMs: overlapInstant,
          displayOffsetMinutes: offsetMinutes,
          theme: themeName,
          holidays: defaultHolidays,
          markets: MARKETS,
        });
        expect(svg.querySelectorAll("[clip-path][transform]")).toHaveLength(0);

        // Zone 3 UTC 12:30 (45000s) to 17:00 (61200s), r = 54..268
        const startDeg = (posMod(45000 + offsetMinutes * 60, 86400) / 86400) * 360;
        const sweepDeg = ((61200 - 45000) / 86400) * 360;
        const inWedgeAngle = (deg: number) => {
          const rel = posMod(deg - startDeg, 360);
          return rel > 0.01 && rel < sweepDeg - 0.01;
        };

        const numsInside: Element[] = [];
        for (const numEl of svg.querySelectorAll("text[data-minute-num]")) {
          const { r, deg } = pointPolar(
            Number(numEl.getAttribute("x")),
            Number(numEl.getAttribute("y"))
          );
          const fill = numEl.getAttribute("fill") ?? "";
          const part =
            numEl.getAttribute("data-numeral-part") ??
            numEl.closest("[data-numeral-part]")?.getAttribute("data-numeral-part");
          expect(part === "wedge" || part === "outside").toBe(true);
          expect(numEl.hasAttribute("clip-path")).toBe(false);
          expect(numEl.getAttribute("transform")).toMatch(/^rotate\(/);
          expect(resolveClip(svg, numEl)).not.toBeNull();

          if (part === "wedge") {
            if (r > 54 && r < 268 && inWedgeAngle(deg)) {
              numsInside.push(numEl);
            }
            expect(
              contrastRatio(fill, t.overlap),
              `${themeName} offset=${offsetMinutes} minute numeral ${numEl.textContent} (${fill}) on wedge ${t.overlap}`
            ).toBeGreaterThanOrEqual(4.5);
          } else {
            expect(
              contrastRatio(fill, t.clockGround),
              `${themeName} offset=${offsetMinutes} minute numeral ${numEl.textContent} (${fill}) on ground ${t.clockGround}`
            ).toBeGreaterThanOrEqual(4.5);
          }
        }
        expect(numsInside.length).toBeGreaterThan(0);

        const ticksInside: Element[] = [];
        for (const line of svg.querySelectorAll('[data-layer="ticks"] line')) {
          const mx = (Number(line.getAttribute("x1")) + Number(line.getAttribute("x2"))) / 2;
          const my = (Number(line.getAttribute("y1")) + Number(line.getAttribute("y2"))) / 2;
          const { r, deg } = pointPolar(mx, my);
          const stroke = line.getAttribute("stroke") ?? "";
          const part = line.getAttribute("data-tick-part");
          if (part === "wedge") {
            if (r > 54 && r < 268 && inWedgeAngle(deg)) {
              ticksInside.push(line);
            }
            expect(resolveClip(svg, line)).not.toBeNull();
            expect(
              contrastRatio(stroke, t.overlap),
              `${themeName} offset=${offsetMinutes} tick (${stroke}) on wedge ${t.overlap}`
            ).toBeGreaterThanOrEqual(3);
          } else {
            if (part === "outside") {
              expect(resolveClip(svg, line)).not.toBeNull();
            }
            const surface = r < 236 ? t.grayDisc : t.clockGround;
            expect(
              contrastRatio(stroke, surface),
              `${themeName} offset=${offsetMinutes} tick (${stroke}) on ${surface}`
            ).toBeGreaterThanOrEqual(3);
          }
        }
        expect(ticksInside.length).toBeGreaterThan(0);
      }
    }
  });

  it("documents every active ThemeTokens colour in Spec §15, states superseded clauses, and reconciles §3.6 with §14", () => {
    const specPath = path.join(
      process.cwd(),
      "docs/superpowers/specs/2026-11-27-world-market-clock-design.md"
    );
    const spec = readFileSync(specPath, "utf8");

    expect(spec).toMatch(/## 15\.\s+Addendum.*Sky palette/i);
    const sec15 = spec.slice(spec.indexOf("## 15."));

    for (const themeName of ["light", "dark"] as const) {
      const t = tokens(themeName);
      for (const [key, val] of Object.entries(t)) {
        if (!val) continue;
        expect(
          sec15.toUpperCase(),
          `Spec §15 missing ${themeName}.${key} (${val})`
        ).toContain(String(val).toUpperCase());
      }
    }

    expect(sec15).toContain("§5.2");
    expect(sec15).toContain("§5.7");
    expect(sec15).toContain("C1");
    expect(sec15).toContain("C2");
    expect(sec15).toContain("C4");
    expect(sec15).toContain("#2A343F");
    expect(sec15).toContain("§3.7");
    expect(sec15).toContain("§13");
    expect(sec15).toContain("#0B1220");

    // Line ~186 reconciled with §14
    expect(spec).not.toContain("A display timezone is a **fixed UTC offset**, not an IANA zone.");

    // Zero legacy hexes in the spec file
    const upperSpec = spec.toUpperCase();
    for (const bare of buildLegacyHexFragments()) {
      expect(upperSpec, `Spec still contains legacy hex ${bare}`).not.toContain(bare);
    }
  });

  it("renders dark outlines (strokes) on dark-mode hour, minute, and second hands so every hand reaches >= 3:1 against open arcs, closed arcs, wedges, disc, and ground", () => {
    function collectHandColors(handGroup: Element | null): {
      fills: string[];
      strokes: string[];
      all: string[];
    } {
      const fills: string[] = [];
      const strokes: string[] = [];
      if (!handGroup) return { fills, strokes, all: [] };
      for (const el of handGroup.querySelectorAll("*")) {
        const f = el.getAttribute("fill");
        if (f && f !== "none") fills.push(f);
        const s = el.getAttribute("stroke");
        if (s && s !== "none") strokes.push(s);
      }
      return { fills, strokes, all: [...fills, ...strokes] };
    }

    for (const themeName of ["light", "dark"] as const) {
      const t = tokens(themeName);
      const surfaces = [t.clockGround, t.grayDisc, t.overlap, t.openArc, t.closedArc];

      // Token-level check: max(hand colour vs surface, outline colour vs surface) >= 3:1
      for (const [handLabel, handColor] of [
        ["hour/minute", t.hourMinuteHand],
        ["second", t.secondHand],
      ] as const) {
        for (const surface of surfaces) {
          const best = t.handOutline
            ? Math.max(contrastRatio(handColor, surface), contrastRatio(t.handOutline, surface))
            : contrastRatio(handColor, surface);
          expect(
            best,
            `${themeName} ${handLabel} hand (${handColor} / outline ${t.handOutline || "none"}) vs ${surface}`
          ).toBeGreaterThanOrEqual(3);
        }
      }

      // Rendered SVG check on main face and mini clock
      const svg = renderClockFace({
        instantMs: FROZEN_UTC_MS,
        displayOffsetMinutes: FROZEN_DISPLAY_OFFSET_MINUTES,
        theme: themeName,
        holidays: defaultHolidays,
        markets: MARKETS,
      });

      for (const handName of ["hour", "minute", "second"] as const) {
        const group = svg.querySelector(`[data-hand="${handName}"]`);
        expect(group, `${themeName} [data-hand="${handName}"]`).not.toBeNull();
        const { strokes, all } = collectHandColors(group);
        expect(all.length).toBeGreaterThan(0);

        if (themeName === "dark") {
          expect(t.handOutline).toBe("#0B1220");
          expect(
            strokes.map((s) => s.toUpperCase()),
            `dark ${handName} hand must include dark outline stroke`
          ).toContain(t.handOutline.toUpperCase());

          if (handName === "hour" || handName === "minute") {
            const poly = group!.querySelector("polygon");
            expect(poly).not.toBeNull();
            expect(poly!.getAttribute("stroke")?.toUpperCase()).toBe(t.handOutline.toUpperCase());
            expect(poly!.getAttribute("paint-order")).toBe("stroke");
            expect(Number(poly!.getAttribute("stroke-width"))).toBeCloseTo(2.8, 5);
          } else {
            const secOutline = group!.querySelector('[data-hand-outline="second"]');
            const secLine = group!.querySelector("line");
            expect(secOutline).not.toBeNull();
            expect(secLine).not.toBeNull();
            expect(secOutline!.getAttribute("stroke")?.toUpperCase()).toBe(
              t.handOutline.toUpperCase()
            );
            expect(Number(secOutline!.getAttribute("stroke-width"))).toBeCloseTo(4.6, 5);
            expect(group!.firstElementChild).toBe(secOutline);
          }
        }

        for (const surface of surfaces) {
          const bestRendered = Math.max(...all.map((c) => contrastRatio(c, surface)));
          expect(
            bestRendered,
            `rendered ${themeName} ${handName} hand vs ${surface}`
          ).toBeGreaterThanOrEqual(3);
        }
      }

      if (themeName === "dark") {
        const miniSvg = renderMiniClock({
          market: marketById("tokyo"),
          instantMs: FROZEN_UTC_MS,
          theme: "dark",
          holidays: defaultHolidays,
        });
        for (const handName of ["hour", "minute", "second"] as const) {
          const miniHand = miniSvg.querySelector(`[data-mini-hand="${handName}"]`);
          expect(miniHand, `dark mini ${handName} hand`).not.toBeNull();
          const { strokes } = collectHandColors(miniHand);
          expect(strokes.map((s) => s.toUpperCase())).toContain("#0B1220");
        }
      }
    }
  });

  it("enforces dark main-face hand outline widths (hour/minute >= 2.6, second outline - line >= 2.5) to kill zero/thin outline mutants", () => {
    const darkTokens = tokens("dark");
    const svg = renderClockFace({
      instantMs: utcMs("2026-12-01T14:50:50Z"),
      displayOffsetMinutes: 7 * 60,
      theme: "dark",
      holidays: defaultHolidays,
      markets: MARKETS,
    });

    for (const handName of ["hour", "minute"] as const) {
      const poly = svg.querySelector(`[data-hand="${handName}"] polygon`);
      expect(poly, `dark main ${handName} polygon`).not.toBeNull();
      expect(poly!.getAttribute("stroke")?.toUpperCase()).toBe(
        darkTokens.handOutline.toUpperCase()
      );
      expect(poly!.getAttribute("paint-order")).toBe("stroke");
      const strokeWidthAttr = poly!.getAttribute("stroke-width");
      expect(strokeWidthAttr, `dark ${handName} stroke-width attribute`).not.toBeNull();
      const strokeWidth = Number(strokeWidthAttr);
      expect(Number.isFinite(strokeWidth)).toBe(true);
      expect(
        strokeWidth,
        `dark main ${handName} polygon stroke-width must be >= 2.6`
      ).toBeGreaterThanOrEqual(2.6);
    }

    const secGroup = svg.querySelector('[data-hand="second"]');
    expect(secGroup).not.toBeNull();
    const secOutline = secGroup!.querySelector('[data-hand-outline="second"]');
    const secLine = secGroup!.querySelector("line");
    expect(secOutline, "dark second-hand outline underlay").not.toBeNull();
    expect(secLine, "dark second-hand line").not.toBeNull();
    expect(secOutline!.getAttribute("stroke")?.toUpperCase()).toBe(
      darkTokens.handOutline.toUpperCase()
    );
    expect(secGroup!.firstElementChild).toBe(secOutline);

    const outlineWidth = Number(secOutline!.getAttribute("stroke-width"));
    const lineWidth = Number(secLine!.getAttribute("stroke-width"));
    expect(Number.isFinite(outlineWidth)).toBe(true);
    expect(Number.isFinite(lineWidth)).toBe(true);
    expect(lineWidth).toBeGreaterThan(0);
    expect(
      outlineWidth - lineWidth,
      "dark second-hand outline width minus line width must be >= 2.5"
    ).toBeGreaterThanOrEqual(2.5);
  });

  it("clips every wedge-edge-straddling minute numeral (>= 4.5:1) and tick/hour-line (>= 3:1) across all 39 OFFSET_TOKENS x 6 instants in both themes", () => {
    expect(OFFSET_TOKENS).toHaveLength(39);
    const instants = [
      "2026-12-01T01:00:00Z",
      "2026-12-01T09:00:00Z",
      "2026-12-01T14:00:00Z",
      "2026-12-01T19:30:00Z",
      "2026-12-01T20:30:00Z",
      "2026-07-01T19:30:00Z",
    ] as const;

    const angularDist = (a: number, b: number): number => {
      const d = positiveMod(a - b, 360);
      return Math.min(d, 360 - d);
    };

    const findClipHolder = (el: Element): Element | null => {
      let cur: Element | null = el;
      while (cur && cur.tagName.toLowerCase() !== "svg") {
        if (cur.hasAttribute("clip-path") || cur.hasAttribute("mask")) {
          return cur;
        }
        cur = cur.parentElement;
      }
      return null;
    };

    const assertNoClipWithTransform = (root: Element): void => {
      const stack: Element[] = [root];
      while (stack.length > 0) {
        const cur = stack.pop()!;
        if (cur.hasAttribute("clip-path") || cur.hasAttribute("mask")) {
          expect(cur.hasAttribute("transform")).toBe(false);
        }
        for (let i = 0; i < cur.children.length; i++) {
          stack.push(cur.children[i]);
        }
      }
    };

    const parseUrlRefId = (el: Element): string | null => {
      const holder = findClipHolder(el);
      if (!holder) return null;
      expect(holder.hasAttribute("transform")).toBe(false);
      const refAttr = holder.getAttribute("clip-path") ?? holder.getAttribute("mask") ?? "";
      const match = /^url\(#([^)]+)\)$/.exec(refAttr);
      return match ? match[1] : null;
    };

    const indexSvgForEdgeCheck = (svg: SVGSVGElement) => {
      const clipDefs = new Map<string, Element>();
      const numerals = new Map<string, Element>();
      const minuteTicks = new Map<string, Element>();
      const hourLines = new Map<string, Element>();

      assertNoClipWithTransform(svg);

      for (const child of Array.from(svg.children)) {
        if (child.tagName.toLowerCase() === "defs") {
          for (const defEl of Array.from(child.children)) {
            const tag = defEl.tagName.toLowerCase();
            if ((tag === "clippath" || tag === "mask") && defEl.id) {
              const firstPath = Array.from(defEl.children).find(
                (c) => c.tagName.toLowerCase() === "path" && (c.getAttribute("d") ?? "").trim().length > 0
              );
              if (firstPath) {
                clipDefs.set(defEl.id, defEl);
              }
            }
          }
        } else if (child.getAttribute("data-layer") === "ticks") {
          for (const item of Array.from(child.children)) {
            if (item.tagName.toLowerCase() === "g") {
              const txt = Array.from(item.children).find((c) => c.hasAttribute("data-minute-num"));
              if (txt) {
                const numLabel = txt.getAttribute("data-minute-num")!;
                const part =
                  txt.getAttribute("data-numeral-part") ??
                  item.getAttribute("data-numeral-part") ??
                  "single";
                numerals.set(`${numLabel}:${part}`, txt);
                continue;
              }
            }
            const numLabel = item.getAttribute("data-minute-num");
            if (numLabel) {
              const part = item.getAttribute("data-numeral-part") ?? "single";
              numerals.set(`${numLabel}:${part}`, item);
              continue;
            }
            const mTick = item.getAttribute("data-minute-tick");
            if (mTick !== null) {
              const part = item.getAttribute("data-tick-part") ?? "single";
              minuteTicks.set(`${mTick}:${part}`, item);
              continue;
            }
            const hLine = item.getAttribute("data-hour-line");
            if (hLine !== null) {
              const part = item.getAttribute("data-tick-part") ?? "single";
              hourLines.set(`${hLine}:${part}`, item);
            }
          }
        }
      }

      return { clipDefs, numerals, minuteTicks, hourLines };
    };

    for (const themeName of ["light", "dark"] as const) {
      const t = tokens(themeName);
      let straddlingNumeralChecks = 0;
      let straddlingMinuteTickChecks = 0;
      let straddlingHourLineChecks = 0;

      for (const offsetToken of OFFSET_TOKENS) {
        const offsetMinutes = parseOffsetToken(offsetToken);
        for (const iso of instants) {
          const instantMs = utcMs(iso);
          const svg = renderClockFace({
            instantMs,
            displayOffsetMinutes: offsetMinutes,
            theme: themeName,
            holidays: defaultHolidays,
            markets: MARKETS,
          });
          const { clipDefs, numerals, minuteTicks, hourLines } = indexSvgForEdgeCheck(svg);

          const zones = activeOverlapZones(instantMs);
          expect(zones.length).toBeGreaterThan(0);

          const edgeDegs: number[] = [];
          for (const zone of zones) {
            const win = OVERLAP_WINDOWS_UTC[zone];
            const startDeg =
              (positiveMod(win.startSeconds + offsetMinutes * 60, 86400) / 86400) * 360;
            const sweepDeg = ((win.endSeconds - win.startSeconds) / 86400) * 360;
            edgeDegs.push(startDeg, positiveMod(startDeg + sweepDeg, 360));
          }

          // Check all 12 minute numerals (05..60)
          for (let m = 0; m < 60; m += 5) {
            const deg = (m / 60) * 360;
            const label = m === 0 ? "60" : String(m).padStart(2, "0");
            const withinEdge = edgeDegs.some((edge) => angularDist(deg, edge) <= 1.6);
            if (!withinEdge) continue;

            straddlingNumeralChecks++;
            const ctx = `${themeName} UTC${offsetToken} ${iso} numeral ${label}`;
            const wedgeCopy = numerals.get(`${label}:wedge`) ?? null;
            const outsideCopy = numerals.get(`${label}:outside`) ?? null;
            expect(wedgeCopy, `${ctx}: missing wedge-clipped copy`).not.toBeNull();
            expect(outsideCopy, `${ctx}: missing outside-clipped copy`).not.toBeNull();

            const wedgeFill = wedgeCopy!.getAttribute("fill") ?? "";
            const outsideFill = outsideCopy!.getAttribute("fill") ?? "";
            expect(
              contrastRatio(wedgeFill, t.overlap),
              `${ctx}: wedge fill ${wedgeFill} vs ${t.overlap}`
            ).toBeGreaterThanOrEqual(4.5);
            expect(
              contrastRatio(outsideFill, t.clockGround),
              `${ctx}: outside fill ${outsideFill} vs ${t.clockGround}`
            ).toBeGreaterThanOrEqual(4.5);
            expect(
              contrastRatio(outsideFill, t.grayDisc),
              `${ctx}: outside fill ${outsideFill} vs ${t.grayDisc}`
            ).toBeGreaterThanOrEqual(4.5);

            const wedgeClipId = parseUrlRefId(wedgeCopy!);
            const outsideClipId = parseUrlRefId(outsideCopy!);
            expect(wedgeClipId && clipDefs.has(wedgeClipId), `${ctx}: wedge clip missing`).toBe(true);
            expect(outsideClipId && clipDefs.has(outsideClipId), `${ctx}: outside clip missing`).toBe(
              true
            );
            expect(wedgeClipId).not.toBe(outsideClipId);
          }

          // Check straddling minute ticks (m = 0..59)
          for (let m = 0; m < 60; m++) {
            const deg = (m / 60) * 360;
            if (!edgeDegs.some((edge) => angularDist(deg, edge) <= 1.6)) continue;

            straddlingMinuteTickChecks++;
            const ctx = `${themeName} UTC${offsetToken} ${iso} minute-tick ${m}`;
            const wTick = minuteTicks.get(`${m}:wedge`) ?? null;
            const oTick = minuteTicks.get(`${m}:outside`) ?? null;
            expect(wTick, `${ctx}: missing wedge tick copy`).not.toBeNull();
            expect(oTick, `${ctx}: missing outside tick copy`).not.toBeNull();

            expect(
              contrastRatio(wTick!.getAttribute("stroke") ?? "", t.overlap),
              `${ctx}: wedge tick stroke vs overlap`
            ).toBeGreaterThanOrEqual(3);
            expect(
              contrastRatio(oTick!.getAttribute("stroke") ?? "", t.clockGround),
              `${ctx}: outside tick stroke vs ground`
            ).toBeGreaterThanOrEqual(3);

            const wClipId = parseUrlRefId(wTick!);
            const oClipId = parseUrlRefId(oTick!);
            expect(wClipId && clipDefs.has(wClipId), `${ctx}: wedge tick clip`).toBe(true);
            expect(oClipId && clipDefs.has(oClipId), `${ctx}: outside tick clip`).toBe(true);
            expect(wClipId).not.toBe(oClipId);
          }

          // Check straddling radial hour lines (h = 0..23, outer wedge-crossing segment)
          for (let h = 0; h < 24; h++) {
            const deg = (h / 24) * 360;
            if (!edgeDegs.some((edge) => angularDist(deg, edge) <= 1.6)) continue;

            straddlingHourLineChecks++;
            const ctx = `${themeName} UTC${offsetToken} ${iso} hour-line ${h}`;
            const wLine = hourLines.get(`${h}:wedge`) ?? null;
            const oLine = hourLines.get(`${h}:outside`) ?? null;
            expect(wLine, `${ctx}: missing wedge hour-line copy`).not.toBeNull();
            expect(oLine, `${ctx}: missing outside hour-line copy`).not.toBeNull();

            expect(
              contrastRatio(wLine!.getAttribute("stroke") ?? "", t.overlap),
              `${ctx}: wedge hour-line stroke vs overlap`
            ).toBeGreaterThanOrEqual(3);
            expect(
              contrastRatio(oLine!.getAttribute("stroke") ?? "", t.clockGround),
              `${ctx}: outside hour-line stroke vs ground`
            ).toBeGreaterThanOrEqual(3);
            expect(
              contrastRatio(oLine!.getAttribute("stroke") ?? "", t.grayDisc),
              `${ctx}: outside hour-line stroke vs disc`
            ).toBeGreaterThanOrEqual(3);

            const wClipId = parseUrlRefId(wLine!);
            const oClipId = parseUrlRefId(oLine!);
            expect(wClipId && clipDefs.has(wClipId), `${ctx}: wedge hour-line clip`).toBe(true);
            expect(oClipId && clipDefs.has(oClipId), `${ctx}: outside hour-line clip`).toBe(true);
            expect(wClipId).not.toBe(oClipId);
          }
        }
      }

      expect(straddlingNumeralChecks).toBe(177);
      expect(straddlingMinuteTickChecks).toBeGreaterThanOrEqual(177);
      expect(straddlingHourLineChecks).toBeGreaterThanOrEqual(177);
    }
  });
});
