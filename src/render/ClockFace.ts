import type { HolidayProvider, Market, ThemeName } from "../session/types";
import { arcStartDeg, arcSweepDeg, handAngles, positiveMod } from "../session/angles";
import { activeOverlapZones, OVERLAP_WINDOWS_UTC } from "../session/overlaps";
import { isOpen, marketUtcOffsetMinutes } from "../session/status";
import {
  annularSectorPath,
  arcLabelPath,
  BEZEL_INNER,
  BEZEL_OUTER,
  CENTRE,
  DOT_RADIUS_FROM_CENTRE,
  FACE_SIZE,
  fullRingPath,
  polarPoint,
  shouldFlipLabel,
} from "./geometry";
import { tokens } from "./theme";

const SVG_NS = "http://www.w3.org/2000/svg";
let faceInstanceCounter = 0;

export interface ClockFaceInput {
  instantMs: number;
  displayOffsetMinutes: number;
  theme: ThemeName;
  holidays: HolidayProvider;
  markets: readonly Market[];
}

export function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number> = {}
): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

export function renderClockFace(input: ClockFaceInput): SVGSVGElement {
  const uid = ++faceInstanceCounter;
  const t = tokens(input.theme);
  const isDark = input.theme === "dark";

  const svg = svgEl("svg", {
    viewBox: `0 0 ${FACE_SIZE} ${FACE_SIZE}`,
    width: FACE_SIZE,
    height: FACE_SIZE,
    role: "img",
    "aria-label": "World Market Clock 24-hour session dial",
    "data-main-clock": "true",
    "data-clock-theme": input.theme,
  });

  const defs = svgEl("defs");
  svg.appendChild(defs);

  // Clock ground inside bezel
  svg.appendChild(
    svgEl("circle", {
      cx: CENTRE,
      cy: CENTRE,
      r: BEZEL_INNER,
      fill: t.clockGround,
    })
  );

  // Subtle gray disc behind session rings
  svg.appendChild(
    svgEl("circle", {
      cx: CENTRE,
      cy: CENTRE,
      r: 236,
      fill: t.grayDisc,
    })
  );

  // Layer placeholders in exact visual z-order
  const overlapsGroup = svgEl("g", { "data-layer": "overlaps" });
  const ticksGroup = svgEl("g", { "data-layer": "ticks" });
  const arcsGroup = svgEl("g", { "data-layer": "arcs" });
  const centreGroup = svgEl("g", { "data-layer": "centre" });
  const dotsGroup = svgEl("g", { "data-layer": "dots" });
  const bezelGroup = svgEl("g", { "data-layer": "bezel" });
  const handsGroup = svgEl("g", { "data-layer": "hands" });
  const hubGroup = svgEl("g", { "data-layer": "hub" });

  svg.append(
    overlapsGroup,
    ticksGroup,
    arcsGroup,
    centreGroup,
    dotsGroup,
    bezelGroup,
    handsGroup,
    hubGroup
  );

  // Overlap wedges drawn under the arcs in display-zone coordinates (r = 54 .. BEZEL_INNER)
  const WEDGE_INNER_R = 54;
  const allWedgeEdgeDegs: number[] = [];
  const activeZones = activeOverlapZones(input.instantMs);
  for (const zone of activeZones) {
    const win = OVERLAP_WINDOWS_UTC[zone];
    const startSec = positiveMod(win.startSeconds + input.displayOffsetMinutes * 60, 86400);
    const startDeg = (startSec / 86400) * 360;
    const sweepDeg = ((win.endSeconds - win.startSeconds) / 86400) * 360;
    allWedgeEdgeDegs.push(startDeg, positiveMod(startDeg + sweepDeg, 360));
    overlapsGroup.appendChild(
      svgEl("path", {
        "data-overlap-zone": String(zone),
        d: annularSectorPath(CENTRE, CENTRE, WEDGE_INNER_R, BEZEL_INNER, startDeg, sweepDeg),
        fill: t.overlap,
      })
    );
  }

  // Merge contiguous UTC overlap windows (e.g. zones 4 + 5: 19:00..20:00 + 20:00..21:00 -> 19:00..21:00)
  // so clipPaths have no internal seam at 20:00 UTC.
  const sortedUtcWindows = activeZones
    .map((zone) => ({ ...OVERLAP_WINDOWS_UTC[zone] }))
    .sort((a, b) => a.startSeconds - b.startSeconds);
  const mergedUtcWindows: Array<{ startSeconds: number; endSeconds: number }> = [];
  for (const win of sortedUtcWindows) {
    const prev = mergedUtcWindows[mergedUtcWindows.length - 1];
    if (prev && win.startSeconds <= prev.endSeconds) {
      prev.endSeconds = Math.max(prev.endSeconds, win.endSeconds);
    } else {
      mergedUtcWindows.push({ ...win });
    }
  }
  const mergedWedgeSpans = mergedUtcWindows.map((win) => {
    const startSec = positiveMod(win.startSeconds + input.displayOffsetMinutes * 60, 86400);
    const startDeg = (startSec / 86400) * 360;
    const sweepDeg = ((win.endSeconds - win.startSeconds) / 86400) * 360;
    return { startDeg, sweepDeg };
  });

  const hasActiveWedge = mergedWedgeSpans.length > 0;
  const wedgeClipId = `wmc-wedge-clip-${uid}`;
  const outsideClipId = `wmc-outside-clip-${uid}`;

  if (hasActiveWedge) {
    const wedgeClip = svgEl("clipPath", {
      id: wedgeClipId,
      clipPathUnits: "userSpaceOnUse",
    });
    const outsideSubpaths = [`M 0 0 V ${FACE_SIZE} H ${FACE_SIZE} V 0 Z`];
    for (const span of mergedWedgeSpans) {
      const sectorD = annularSectorPath(
        CENTRE,
        CENTRE,
        WEDGE_INNER_R,
        BEZEL_INNER,
        span.startDeg,
        span.sweepDeg
      );
      wedgeClip.appendChild(svgEl("path", { d: sectorD }));
      outsideSubpaths.push(sectorD);
    }
    const outsideClip = svgEl("clipPath", {
      id: outsideClipId,
      clipPathUnits: "userSpaceOnUse",
    });
    outsideClip.appendChild(
      svgEl("path", {
        d: outsideSubpaths.join(" "),
        "clip-rule": "evenodd",
        "fill-rule": "evenodd",
      })
    );
    defs.append(wedgeClip, outsideClip);
  }

  const NUMERAL_EDGE_DEG = 2.0;
  const TICK_EDGE_DEG = 1.65;

  function angularDistDeg(a: number, b: number): number {
    const diff = positiveMod(a - b, 360);
    return Math.min(diff, 360 - diff);
  }

  function straddlesWedgeEdge(deg: number, halfWidthDeg: number): boolean {
    return allWedgeEdgeDegs.some((edgeDeg) => angularDistDeg(deg, edgeDeg) <= halfWidthDeg);
  }

  function isInsideMergedWedge(deg: number): boolean {
    for (const span of mergedWedgeSpans) {
      const rel = positiveMod(deg - span.startDeg, 360);
      if (rel > 0 && rel < span.sweepDeg) {
        return true;
      }
    }
    return false;
  }

  // 24 radial hour lines from hub out to bezel inner edge (split at wedge inner edge and across wedge boundaries)
  for (let h = 0; h < 24; h++) {
    const deg = (h / 24) * 360;
    const strokeWidth = h % 6 === 0 ? 1.2 : 0.75;
    if (!hasActiveWedge) {
      const p1 = polarPoint(CENTRE, CENTRE, 14, deg);
      const p2 = polarPoint(CENTRE, CENTRE, BEZEL_INNER, deg);
      ticksGroup.appendChild(
        svgEl("line", {
          x1: p1.x.toFixed(2),
          y1: p1.y.toFixed(2),
          x2: p2.x.toFixed(2),
          y2: p2.y.toFixed(2),
          stroke: t.tick,
          "stroke-width": strokeWidth,
          "data-hour-line": String(h),
        })
      );
      continue;
    }

    const straddles = straddlesWedgeEdge(deg, TICK_EDGE_DEG);
    const inWedge = isInsideMergedWedge(deg);
    if (straddles || inWedge) {
      const pInnerStart = polarPoint(CENTRE, CENTRE, 14, deg);
      const pWedgeEdge = polarPoint(CENTRE, CENTRE, WEDGE_INNER_R, deg);
      const pOuterEnd = polarPoint(CENTRE, CENTRE, BEZEL_INNER, deg);
      ticksGroup.appendChild(
        svgEl("line", {
          x1: pInnerStart.x.toFixed(2),
          y1: pInnerStart.y.toFixed(2),
          x2: pWedgeEdge.x.toFixed(2),
          y2: pWedgeEdge.y.toFixed(2),
          stroke: t.tick,
          "stroke-width": strokeWidth,
          "data-hour-inner": String(h),
        })
      );
      ticksGroup.appendChild(
        svgEl("line", {
          x1: pWedgeEdge.x.toFixed(2),
          y1: pWedgeEdge.y.toFixed(2),
          x2: pOuterEnd.x.toFixed(2),
          y2: pOuterEnd.y.toFixed(2),
          stroke: t.wedgeTick,
          "stroke-width": strokeWidth,
          "data-hour-line": String(h),
          "data-tick-part": "wedge",
          "clip-path": `url(#${wedgeClipId})`,
        })
      );
      if (straddles) {
        ticksGroup.appendChild(
          svgEl("line", {
            x1: pWedgeEdge.x.toFixed(2),
            y1: pWedgeEdge.y.toFixed(2),
            x2: pOuterEnd.x.toFixed(2),
            y2: pOuterEnd.y.toFixed(2),
            stroke: t.tick,
            "stroke-width": strokeWidth,
            "data-hour-line": String(h),
            "data-tick-part": "outside",
            "clip-path": `url(#${outsideClipId})`,
          })
        );
      }
    } else {
      const p1 = polarPoint(CENTRE, CENTRE, 14, deg);
      const p2 = polarPoint(CENTRE, CENTRE, BEZEL_INNER, deg);
      ticksGroup.appendChild(
        svgEl("line", {
          x1: p1.x.toFixed(2),
          y1: p1.y.toFixed(2),
          x2: p2.x.toFixed(2),
          y2: p2.y.toFixed(2),
          stroke: t.tick,
          "stroke-width": strokeWidth,
          "data-hour-line": String(h),
          "data-tick-part": "outside",
          "clip-path": `url(#${outsideClipId})`,
        })
      );
    }
  }

  // 60 minute ticks and minute ring numerals (60 at top, then 05..55)
  for (let m = 0; m < 60; m++) {
    const deg = (m / 60) * 360;
    const isFive = m % 5 === 0;
    const tickWidth = isFive ? 1.1 : 0.7;
    const p1 = polarPoint(CENTRE, CENTRE, isFive ? 260 : 263, deg);
    const p2 = polarPoint(CENTRE, CENTRE, BEZEL_INNER, deg);

    if (!hasActiveWedge) {
      ticksGroup.appendChild(
        svgEl("line", {
          x1: p1.x.toFixed(2),
          y1: p1.y.toFixed(2),
          x2: p2.x.toFixed(2),
          y2: p2.y.toFixed(2),
          stroke: t.tick,
          "stroke-width": tickWidth,
          "data-minute-tick": String(m),
        })
      );
    } else {
      const tickStraddles = straddlesWedgeEdge(deg, TICK_EDGE_DEG);
      const tickInWedge = isInsideMergedWedge(deg);
      if (tickStraddles || tickInWedge) {
        ticksGroup.appendChild(
          svgEl("line", {
            x1: p1.x.toFixed(2),
            y1: p1.y.toFixed(2),
            x2: p2.x.toFixed(2),
            y2: p2.y.toFixed(2),
            stroke: t.wedgeTick,
            "stroke-width": tickWidth,
            "data-minute-tick": String(m),
            "data-tick-part": "wedge",
            "clip-path": `url(#${wedgeClipId})`,
          })
        );
      }
      if (tickStraddles || !tickInWedge) {
        ticksGroup.appendChild(
          svgEl("line", {
            x1: p1.x.toFixed(2),
            y1: p1.y.toFixed(2),
            x2: p2.x.toFixed(2),
            y2: p2.y.toFixed(2),
            stroke: t.tick,
            "stroke-width": tickWidth,
            "data-minute-tick": String(m),
            "data-tick-part": "outside",
            "clip-path": `url(#${outsideClipId})`,
          })
        );
      }
    }

    if (isFive) {
      const label = m === 0 ? "60" : String(m).padStart(2, "0");
      const pos = polarPoint(CENTRE, CENTRE, 250, deg);
      const flip = shouldFlipLabel(deg);
      const rot = flip ? deg - 180 : deg;
      const appendNumeral = (
        fill: string,
        clipOpts?: { part: "wedge" | "outside"; clipId: string }
      ) => {
        const txt = svgEl("text", {
          x: pos.x.toFixed(2),
          y: pos.y.toFixed(2),
          fill,
          "font-size": 11,
          "font-family": '"IBM Plex Sans", Inter, ui-sans-serif, sans-serif',
          "text-anchor": "middle",
          "dominant-baseline": "central",
          transform: `rotate(${rot.toFixed(2)} ${pos.x.toFixed(2)} ${pos.y.toFixed(2)})`,
          "data-minute-num": label,
          ...(clipOpts ? { "data-numeral-part": clipOpts.part } : {}),
        });
        txt.textContent = label;
        if (clipOpts) {
          const wrapper = svgEl("g", {
            "clip-path": `url(#${clipOpts.clipId})`,
            "data-numeral-part": clipOpts.part,
          });
          wrapper.appendChild(txt);
          ticksGroup.appendChild(wrapper);
        } else {
          ticksGroup.appendChild(txt);
        }
      };

      if (!hasActiveWedge) {
        appendNumeral(t.minuteNumeral);
      } else {
        const numStraddles = straddlesWedgeEdge(deg, NUMERAL_EDGE_DEG);
        const numInWedge = isInsideMergedWedge(deg);
        if (numStraddles || numInWedge) {
          appendNumeral(t.wedgeNumeral, {
            part: "wedge",
            clipId: wedgeClipId,
          });
        }
        if (numStraddles || !numInWedge) {
          appendNumeral(t.minuteNumeral, {
            part: "outside",
            clipId: outsideClipId,
          });
        }
      }
    }
  }

  // 18 concentric session arcs drawn directly in display-zone coordinates (no extra group rotation)
  for (const m of input.markets) {
    const open = isOpen(m, input.instantMs, input.holidays);
    const startDeg = arcStartDeg(m, input.instantMs, input.displayOffsetMinutes);
    const sweepDeg = arcSweepDeg(m);
    const midDeg = startDeg + sweepDeg / 2;
    const flip = shouldFlipLabel(midDeg);
    const arcColor = open ? t.openArc : t.closedArc;
    const rMid = (m.ring.inner + m.ring.outer) / 2;
    const labelPathId = `wmc-arc-path-${uid}-${m.id}`;

    defs.appendChild(
      svgEl("path", {
        id: labelPathId,
        d: arcLabelPath(CENTRE, CENTRE, rMid, startDeg, sweepDeg, flip),
      })
    );

    const marketGroup = svgEl("g", {
      "data-market": m.id,
      "data-open": String(open),
      "data-flipped": String(flip),
      fill: arcColor,
    });

    marketGroup.appendChild(
      svgEl("path", {
        d: annularSectorPath(CENTRE, CENTRE, m.ring.inner, m.ring.outer, startDeg, sweepDeg),
        fill: arcColor,
      })
    );

    const textEl = svgEl("text", {
      fill: open ? t.openArcLabel : t.closedArcLabel,
      "font-size": 8.2,
      "font-weight": "600",
      "font-family": '"IBM Plex Sans", Inter, ui-sans-serif, sans-serif',
      "letter-spacing": "0.5",
      dy: "2.8",
    });
    const textPathEl = svgEl("textPath", {
      href: `#${labelPathId}`,
      startOffset: "50%",
      "text-anchor": "middle",
    });
    textPathEl.textContent = m.arcLabel;
    textEl.appendChild(textPathEl);
    marketGroup.appendChild(textEl);

    arcsGroup.appendChild(marketGroup);
  }

  // Centre text mark: "World Market Clock" only (inside London inner ring r=59, above hub cap)
  const centreMark = svgEl("text", {
    x: CENTRE,
    y: CENTRE - 33,
    fill: t.centreText,
    "font-size": 9.5,
    "font-weight": "600",
    "font-family": '"IBM Plex Sans", Inter, ui-sans-serif, sans-serif',
    "text-anchor": "middle",
    "data-centre-mark": "true",
  });
  const tspan1 = svgEl("tspan", { x: CENTRE, dy: "0" });
  tspan1.textContent = "World ";
  const tspan2 = svgEl("tspan", { x: CENTRE, dy: "10.5" });
  tspan2.textContent = "Market ";
  const tspan3 = svgEl("tspan", { x: CENTRE, dy: "10.5" });
  tspan3.textContent = "Clock";
  centreMark.append(tspan1, tspan2, tspan3);
  centreGroup.appendChild(centreMark);

  // Teal meridian dots for the nine dotted cities at DOT_RADIUS_FROM_CENTRE (85 px)
  for (const m of input.markets) {
    if (!m.hasDot) continue;
    const offsetMinutes = marketUtcOffsetMinutes(m, input.instantMs);
    const midnightDisplaySec = positiveMod(
      input.displayOffsetMinutes * 60 - offsetMinutes * 60,
      86400
    );
    const deg = (midnightDisplaySec / 86400) * 360;
    const pos = polarPoint(CENTRE, CENTRE, DOT_RADIUS_FROM_CENTRE, deg);
    dotsGroup.appendChild(
      svgEl("circle", {
        cx: pos.x.toFixed(2),
        cy: pos.y.toFixed(2),
        r: 4.2,
        fill: t.cityDot,
        "data-city-dot": m.id,
      })
    );
  }

  // 24-hour bezel ring and numerals (24 at top, then 01..23 clockwise)
  bezelGroup.appendChild(
    svgEl("path", {
      d: fullRingPath(CENTRE, CENTRE, BEZEL_INNER, BEZEL_OUTER),
      fill: t.bezel,
      "fill-rule": "evenodd",
    })
  );

  for (let i = 0; i < 24; i++) {
    const label = i === 0 ? "24" : String(i).padStart(2, "0");
    const deg = (i / 24) * 360;
    const pos = polarPoint(CENTRE, CENTRE, 286, deg);
    const flip = shouldFlipLabel(deg);
    const rot = flip ? deg - 180 : deg;
    const numEl = svgEl("text", {
      x: pos.x.toFixed(2),
      y: pos.y.toFixed(2),
      fill: t.bezelNumeral,
      "font-size": 16,
      "font-weight": "500",
      "font-family": '"IBM Plex Sans", Inter, ui-sans-serif, sans-serif',
      "text-anchor": "middle",
      "dominant-baseline": "central",
      transform: `rotate(${rot.toFixed(2)} ${pos.x.toFixed(2)} ${pos.y.toFixed(2)})`,
      "data-hour-num": label,
    });
    numEl.textContent = label;
    bezelGroup.appendChild(numEl);
  }

  // Hands: hour (24h revolution), minute, second (with dark outline in dark mode)
  const angles = handAngles(input.instantMs, input.displayOffsetMinutes);
  const polygonOutlineAttrs: Record<string, string | number> = t.handOutline
    ? {
        stroke: t.handOutline,
        "stroke-width": 2.8,
        "stroke-linejoin": "round",
        "paint-order": "stroke",
      }
    : {};

  const hourGroup = svgEl("g", {
    "data-hand": "hour",
    transform: `rotate(${angles.hourDeg} ${CENTRE} ${CENTRE})`,
  });
  hourGroup.appendChild(
    svgEl("polygon", {
      points: `${CENTRE - 4.5},${CENTRE + 26} ${CENTRE - 1.2},${CENTRE - 175} ${CENTRE + 1.2},${CENTRE - 175} ${CENTRE + 4.5},${CENTRE + 26}`,
      fill: t.hourMinuteHand,
      ...polygonOutlineAttrs,
    })
  );

  const minuteGroup = svgEl("g", {
    "data-hand": "minute",
    transform: `rotate(${angles.minuteDeg} ${CENTRE} ${CENTRE})`,
  });
  minuteGroup.appendChild(
    svgEl("polygon", {
      points: `${CENTRE - 3.6},${CENTRE + 32} ${CENTRE - 0.9},${CENTRE - 253} ${CENTRE + 0.9},${CENTRE - 253} ${CENTRE + 3.6},${CENTRE + 32}`,
      fill: t.hourMinuteHand,
      ...polygonOutlineAttrs,
    })
  );

  const secondGroup = svgEl("g", {
    "data-hand": "second",
    transform: `rotate(${angles.secondDeg} ${CENTRE} ${CENTRE})`,
  });
  if (t.handOutline) {
    secondGroup.appendChild(
      svgEl("path", {
        "data-hand-outline": "second",
        d: `M ${CENTRE} ${CENTRE + 40} L ${CENTRE} ${CENTRE - 259}`,
        fill: "none",
        stroke: t.handOutline,
        "stroke-width": 4.6,
        "stroke-linecap": "round",
      })
    );
  }
  secondGroup.appendChild(
    svgEl("line", {
      x1: CENTRE,
      y1: CENTRE + 40,
      x2: CENTRE,
      y2: CENTRE - 259,
      stroke: t.secondHand,
      "stroke-width": isDark ? 1.6 : 1.9,
      "stroke-linecap": "round",
    })
  );

  handsGroup.append(hourGroup, minuteGroup, secondGroup);

  // Hub cap covering hand roots
  hubGroup.appendChild(
    svgEl("circle", {
      cx: CENTRE,
      cy: CENTRE,
      r: 9,
      fill: "#64748B",
      stroke: isDark ? "#94A3B8" : "#334155",
      "stroke-width": 1,
    })
  );

  return svg;
}
