import { arcSweepDeg, handAngles } from "../session/angles";
import { isOpen, marketUtcOffsetMinutes, zonedParts } from "../session/status";
import type { HolidayProvider, Market, ThemeName } from "../session/types";
import { svgEl } from "./ClockFace";
import { annularSectorPath, fullRingPath, polarPoint, shouldFlipLabel } from "./geometry";
import { tokens } from "./theme";

const MINI_W = 199;
const MINI_H = 220;
const CX = 99.5;
const CY = 95;
const R_OUTER = 93;
const R_INNER = 80;

export interface MiniClockOptions {
  market: Market;
  instantMs: number;
  theme: ThemeName;
  holidays: HolidayProvider;
}

export function renderMiniClock(opts: MiniClockOptions): SVGSVGElement {
  const { market, instantMs, theme, holidays } = opts;
  const t = tokens(theme);
  const open = isOpen(market, instantMs, holidays);
  const localOffsetMinutes = marketUtcOffsetMinutes(market, instantMs);
  const parts = zonedParts(market.ianaTz, instantMs, market.standardOffsetMinutes ?? 0);
  const angles = handAngles(instantMs, localOffsetMinutes);

  const hh = String(parts.hour).padStart(2, "0");
  const mm = String(parts.minute).padStart(2, "0");
  const ss = String(parts.second).padStart(2, "0");
  const digital = `${hh}:${mm}:${ss}`;

  const svg = svgEl("svg", {
    viewBox: `0 0 ${MINI_W} ${MINI_H}`,
    width: MINI_W,
    height: MINI_H,
    role: "img",
    "aria-label": `${market.city} local market clock`,
    "data-mini-clock": market.id,
    "data-open": String(open),
  });

  // Ground and inner disc
  svg.appendChild(svgEl("circle", { cx: CX, cy: CY, r: R_INNER, fill: t.clockGround }));
  svg.appendChild(svgEl("circle", { cx: CX, cy: CY, r: 70, fill: t.grayDisc }));

  // Radial hour ticks
  for (let h = 0; h < 24; h++) {
    const deg = (h / 24) * 360;
    const p1 = polarPoint(CX, CY, 8, deg);
    const p2 = polarPoint(CX, CY, R_INNER, deg);
    svg.appendChild(
      svgEl("line", {
        x1: p1.x.toFixed(2),
        y1: p1.y.toFixed(2),
        x2: p2.x.toFixed(2),
        y2: p2.y.toFixed(2),
        stroke: t.tick,
        "stroke-width": h % 6 === 0 ? 0.9 : 0.5,
      })
    );
  }

  // Single session arc in the market's local time
  const startDeg = (market.openSeconds / 86400) * 360;
  const sweepDeg = arcSweepDeg(market);
  const arcColor = open ? t.openArc : t.closedArc;
  svg.appendChild(
    svgEl("path", {
      d: annularSectorPath(CX, CY, 52, 66, startDeg, sweepDeg),
      fill: arcColor,
    })
  );

  // 24-hour bezel + numerals
  svg.appendChild(
    svgEl("path", {
      d: fullRingPath(CX, CY, R_INNER, R_OUTER),
      fill: t.bezel,
      "fill-rule": "evenodd",
    })
  );

  for (let i = 0; i < 24; i++) {
    const label = i === 0 ? "24" : String(i).padStart(2, "0");
    const deg = (i / 24) * 360;
    const pos = polarPoint(CX, CY, 86.5, deg);
    const flip = shouldFlipLabel(deg);
    const rot = flip ? deg - 180 : deg;
    const numEl = svgEl("text", {
      x: pos.x.toFixed(2),
      y: pos.y.toFixed(2),
      fill: t.bezelNumeral,
      "font-size": 6.2,
      "font-weight": "500",
      "font-family": '"IBM Plex Sans", Inter, ui-sans-serif, sans-serif',
      "text-anchor": "middle",
      "dominant-baseline": "central",
      transform: `rotate(${rot.toFixed(2)} ${pos.x.toFixed(2)} ${pos.y.toFixed(2)})`,
    });
    numEl.textContent = label;
    svg.appendChild(numEl);
  }

  // Local hands (with thin dark outline in dark mode)
  const miniOutlineAttrs: Record<string, string | number> = t.handOutline
    ? {
        stroke: t.handOutline,
        "stroke-width": 0.9,
        "stroke-linejoin": "round",
        "paint-order": "stroke",
      }
    : {};

  const hourGroup = svgEl("g", {
    "data-mini-hand": "hour",
    transform: `rotate(${angles.hourDeg} ${CX} ${CY})`,
  });
  hourGroup.appendChild(
    svgEl("polygon", {
      points: `${CX - 2.2},${CY + 10} ${CX - 0.7},${CY - 52} ${CX + 0.7},${CY - 52} ${CX + 2.2},${CY + 10}`,
      fill: t.hourMinuteHand,
      ...miniOutlineAttrs,
    })
  );

  const minuteGroup = svgEl("g", {
    "data-mini-hand": "minute",
    transform: `rotate(${angles.minuteDeg} ${CX} ${CY})`,
  });
  minuteGroup.appendChild(
    svgEl("polygon", {
      points: `${CX - 1.8},${CY + 12} ${CX - 0.5},${CY - 74} ${CX + 0.5},${CY - 74} ${CX + 1.8},${CY + 12}`,
      fill: t.hourMinuteHand,
      ...miniOutlineAttrs,
    })
  );

  const secondGroup = svgEl("g", {
    "data-mini-hand": "second",
    transform: `rotate(${angles.secondDeg} ${CX} ${CY})`,
  });
  if (t.handOutline) {
    secondGroup.appendChild(
      svgEl("path", {
        "data-hand-outline": "second",
        d: `M ${CX} ${CY + 14} L ${CX} ${CY - 76}`,
        fill: "none",
        stroke: t.handOutline,
        "stroke-width": 2.2,
        "stroke-linecap": "round",
      })
    );
  }
  secondGroup.appendChild(
    svgEl("line", {
      x1: CX,
      y1: CY + 14,
      x2: CX,
      y2: CY - 76,
      stroke: t.secondHand,
      "stroke-width": 1,
    })
  );

  svg.append(hourGroup, minuteGroup, secondGroup);
  svg.appendChild(svgEl("circle", { cx: CX, cy: CY, r: 3.8, fill: "#64748B" }));

  // Digital local HH:MM:SS and city name under the face
  const caption = svgEl("text", {
    x: CX,
    y: 204,
    fill: t.chromeText,
    "font-size": 11,
    "font-weight": "600",
    "font-family": 'Verdana, "IBM Plex Sans", ui-sans-serif, sans-serif',
    "text-anchor": "middle",
  });
  const timeSpan = svgEl("tspan", { x: CX, dy: "0" });
  timeSpan.textContent = `${digital} `;
  const citySpan = svgEl("tspan", { x: CX, dy: "13", "font-size": 10.5, "font-weight": "500" });
  citySpan.textContent = market.city;
  caption.append(timeSpan, citySpan);
  svg.appendChild(caption);

  return svg;
}
