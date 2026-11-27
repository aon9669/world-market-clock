import type { HolidayProvider, LocalYmd, Market } from "./types";

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

const formatters = new Map<string, Intl.DateTimeFormat>();
const warnedZones = new Set<string>();

function getFormatter(timeZone: string): Intl.DateTimeFormat | null {
  const cached = formatters.get(timeZone);
  if (cached) return cached;
  try {
    const fmt = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    formatters.set(timeZone, fmt);
    return fmt;
  } catch {
    if (!warnedZones.has(timeZone)) {
      warnedZones.add(timeZone);
      console.warn(`World Market Clock: unsupported IANA zone "${timeZone}"; falling back to standard offset.`);
    }
    return null;
  }
}

export function zonedParts(
  timeZone: string,
  instantMs: number,
  fallbackOffsetMinutes = 0
): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekday: number;
} {
  const fmt = getFormatter(timeZone);
  if (!fmt) {
    const d = new Date(instantMs + fallbackOffsetMinutes * 60_000);
    return {
      year: d.getUTCFullYear(),
      month: d.getUTCMonth() + 1,
      day: d.getUTCDate(),
      hour: d.getUTCHours(),
      minute: d.getUTCMinutes(),
      second: d.getUTCSeconds(),
      weekday: d.getUTCDay(),
    };
  }
  const parts = fmt.formatToParts(new Date(instantMs));
  let year = 0;
  let month = 0;
  let day = 0;
  let hour = 0;
  let minute = 0;
  let second = 0;
  let weekday = 0;
  for (const p of parts) {
    switch (p.type) {
      case "year":
        year = Number(p.value);
        break;
      case "month":
        month = Number(p.value);
        break;
      case "day":
        day = Number(p.value);
        break;
      case "hour":
        hour = Number(p.value) % 24;
        break;
      case "minute":
        minute = Number(p.value);
        break;
      case "second":
        second = Number(p.value);
        break;
      case "weekday":
        weekday = WEEKDAY_MAP[p.value] ?? 0;
        break;
    }
  }
  return { year, month, day, hour, minute, second, weekday };
}

export function localYmd(market: Market, instantMs: number): LocalYmd {
  const p = zonedParts(market.ianaTz, instantMs, market.standardOffsetMinutes ?? 0);
  return { year: p.year, month: p.month, day: p.day };
}

export function localSecondsOfDay(market: Market, instantMs: number): number {
  const p = zonedParts(market.ianaTz, instantMs, market.standardOffsetMinutes ?? 0);
  return p.hour * 3600 + p.minute * 60 + p.second;
}

export function zoneUtcOffsetMinutes(
  timeZone: string,
  instantMs: number,
  fallbackOffsetMinutes = 0
): number {
  const wholeSecMs = Math.floor(instantMs / 1000) * 1000;
  const p = zonedParts(timeZone, wholeSecMs, fallbackOffsetMinutes);
  const wallMs = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  const diff = Math.round((wallMs - wholeSecMs) / 60_000);
  return diff === 0 ? 0 : diff;
}

export function marketUtcOffsetMinutes(market: Market, instantMs: number): number {
  return zoneUtcOffsetMinutes(market.ianaTz, instantMs, market.standardOffsetMinutes ?? 0);
}

export function isOpen(market: Market, instantMs: number, holidays: HolidayProvider): boolean {
  const parts = zonedParts(market.ianaTz, instantMs, market.standardOffsetMinutes ?? 0);
  if (market.weekend.includes(parts.weekday)) return false;
  if (holidays.isHoliday(market.id, { year: parts.year, month: parts.month, day: parts.day })) return false;
  const t = parts.hour * 3600 + parts.minute * 60 + parts.second;
  return market.openSeconds < t && t < market.closeSeconds;
}
