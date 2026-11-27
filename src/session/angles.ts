import type { Market } from "./types";
import { marketUtcOffsetMinutes } from "./status";

export function positiveMod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

export function displayParts(instantMs: number, displayOffsetMinutes: number): {
  hour: number;
  minute: number;
  second: number;
  fractionalHours: number;
  fractionalMinutes: number;
} {
  const shifted = instantMs + displayOffsetMinutes * 60_000;
  const d = new Date(shifted);
  const hour = d.getUTCHours();
  const minute = d.getUTCMinutes();
  const second = d.getUTCSeconds();
  const fractionalMinutes = minute + second / 60;
  const fractionalHours = hour + fractionalMinutes / 60;
  return { hour, minute, second, fractionalHours, fractionalMinutes };
}

export function handAngles(instantMs: number, displayOffsetMinutes: number): {
  hourDeg: number;
  minuteDeg: number;
  secondDeg: number;
} {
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
