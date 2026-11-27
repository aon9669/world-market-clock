import { positiveMod } from "../session/angles";

export const FACE_SIZE = 607;
export const CENTRE = 303;
export const BEZEL_OUTER = 304;
export const BEZEL_INNER = 268;
export const DOT_RADIUS_FROM_CENTRE = 85;

export function shouldFlipLabel(midDeg: number): boolean {
  const m = positiveMod(midDeg, 360);
  return m >= 90 && m < 270;
}

export function polarPoint(cx: number, cy: number, r: number, degFromTopClockwise: number): { x: number; y: number } {
  const rad = (degFromTopClockwise * Math.PI) / 180;
  return {
    x: cx + r * Math.sin(rad),
    y: cy - r * Math.cos(rad),
  };
}

function fmt(n: number): string {
  return Number(n.toFixed(3)).toString();
}

export function annularSectorPath(
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  startDeg: number,
  sweepDeg: number
): string {
  const endDeg = startDeg + sweepDeg;
  const largeArc = sweepDeg > 180 ? 1 : 0;
  const pOuterStart = polarPoint(cx, cy, rOuter, startDeg);
  const pOuterEnd = polarPoint(cx, cy, rOuter, endDeg);
  if (rInner <= 0) {
    return [
      `M ${fmt(cx)} ${fmt(cy)}`,
      `L ${fmt(pOuterStart.x)} ${fmt(pOuterStart.y)}`,
      `A ${fmt(rOuter)} ${fmt(rOuter)} 0 ${largeArc} 1 ${fmt(pOuterEnd.x)} ${fmt(pOuterEnd.y)}`,
      "Z",
    ].join(" ");
  }
  const pInnerEnd = polarPoint(cx, cy, rInner, endDeg);
  const pInnerStart = polarPoint(cx, cy, rInner, startDeg);
  return [
    `M ${fmt(pOuterStart.x)} ${fmt(pOuterStart.y)}`,
    `A ${fmt(rOuter)} ${fmt(rOuter)} 0 ${largeArc} 1 ${fmt(pOuterEnd.x)} ${fmt(pOuterEnd.y)}`,
    `L ${fmt(pInnerEnd.x)} ${fmt(pInnerEnd.y)}`,
    `A ${fmt(rInner)} ${fmt(rInner)} 0 ${largeArc} 0 ${fmt(pInnerStart.x)} ${fmt(pInnerStart.y)}`,
    "Z",
  ].join(" ");
}

export function fullRingPath(cx: number, cy: number, rInner: number, rOuter: number): string {
  return [
    `M ${fmt(cx)} ${fmt(cy - rOuter)}`,
    `A ${fmt(rOuter)} ${fmt(rOuter)} 0 1 1 ${fmt(cx)} ${fmt(cy + rOuter)}`,
    `A ${fmt(rOuter)} ${fmt(rOuter)} 0 1 1 ${fmt(cx)} ${fmt(cy - rOuter)}`,
    `M ${fmt(cx)} ${fmt(cy - rInner)}`,
    `A ${fmt(rInner)} ${fmt(rInner)} 0 1 0 ${fmt(cx)} ${fmt(cy + rInner)}`,
    `A ${fmt(rInner)} ${fmt(rInner)} 0 1 0 ${fmt(cx)} ${fmt(cy - rInner)}`,
    "Z",
  ].join(" ");
}

export function arcLabelPath(
  cx: number,
  cy: number,
  rMid: number,
  startDeg: number,
  sweepDeg: number,
  flip: boolean
): string {
  const endDeg = startDeg + sweepDeg;
  const largeArc = sweepDeg > 180 ? 1 : 0;
  if (!flip) {
    const p1 = polarPoint(cx, cy, rMid, startDeg);
    const p2 = polarPoint(cx, cy, rMid, endDeg);
    return `M ${fmt(p1.x)} ${fmt(p1.y)} A ${fmt(rMid)} ${fmt(rMid)} 0 ${largeArc} 1 ${fmt(p2.x)} ${fmt(p2.y)}`;
  }
  const p1 = polarPoint(cx, cy, rMid, endDeg);
  const p2 = polarPoint(cx, cy, rMid, startDeg);
  return `M ${fmt(p1.x)} ${fmt(p1.y)} A ${fmt(rMid)} ${fmt(rMid)} 0 ${largeArc} 0 ${fmt(p2.x)} ${fmt(p2.y)}`;
}
