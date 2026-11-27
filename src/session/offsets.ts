import { displayParts } from "./angles";
import type { CityZone } from "./types";

export const CITY_ZONES: readonly CityZone[] = [
  { label: "Bangkok", ianaTz: "Asia/Bangkok" },
  { label: "Tokyo", ianaTz: "Asia/Tokyo" },
  { label: "Hong Kong", ianaTz: "Asia/Hong_Kong" },
  { label: "Shanghai", ianaTz: "Asia/Shanghai" },
  { label: "Singapore", ianaTz: "Asia/Singapore" },
  { label: "Sydney", ianaTz: "Australia/Sydney" },
  { label: "Wellington", ianaTz: "Pacific/Auckland" },
  { label: "Mumbai", ianaTz: "Asia/Kolkata" },
  { label: "Dubai", ianaTz: "Asia/Dubai" },
  { label: "Moscow", ianaTz: "Europe/Moscow" },
  { label: "Johannesburg", ianaTz: "Africa/Johannesburg" },
  { label: "Frankfurt", ianaTz: "Europe/Berlin" },
  { label: "London", ianaTz: "Europe/London" },
  { label: "New York", ianaTz: "America/New_York" },
  { label: "Chicago", ianaTz: "America/Chicago" },
  { label: "Los Angeles", ianaTz: "America/Los_Angeles" },
  { label: "UTC", ianaTz: "Etc/UTC" },
  { label: "Riyadh", ianaTz: "Asia/Riyadh" },
  { label: "Zurich", ianaTz: "Europe/Zurich" },
  { label: "São Paulo", ianaTz: "America/Sao_Paulo" },
  { label: "Toronto", ianaTz: "America/Toronto" },
];

const CITY_BY_ZONE = new Map<string, CityZone>(CITY_ZONES.map((c) => [c.ianaTz, c]));

export function cityByZone(ianaTz: string): CityZone | undefined {
  return CITY_BY_ZONE.get(ianaTz);
}

export function isCityTimeZone(value: string): boolean {
  return CITY_BY_ZONE.has(value);
}

export const OFFSET_TOKENS: readonly string[] = [
  "-12",
  "-11",
  "-10",
  "-9:30",
  "-9",
  "-8",
  "-7",
  "-6",
  "-5",
  "-4",
  "-3:30",
  "-3",
  "-2",
  "-1",
  "+0",
  "+1",
  "+2",
  "+3",
  "+3:30",
  "+4",
  "+4:30",
  "+5",
  "+5:30",
  "+5:45",
  "+6",
  "+6:30",
  "+7",
  "+8",
  "+8:30",
  "+8:45",
  "+9",
  "+9:30",
  "+10",
  "+10:30",
  "+11",
  "+12",
  "+12:45",
  "+13",
  "+14",
];

export function parseOffsetToken(token: string): number {
  const normalized = token.trim().replace(/\u2212/g, "-");
  const match = /^([+-])(\d{1,2})(?::(00|30|45))?$/.exec(normalized);
  if (!match) {
    throw new Error(`Invalid UTC offset token: ${token}`);
  }
  const sign = match[1] === "-" ? -1 : 1;
  const hours = Number(match[2]);
  const mins = match[3] ? Number(match[3]) : 0;
  const total = sign * (hours * 60 + mins);
  return total === 0 ? 0 : total;
}

export function formatOffsetToken(minutes: number): string {
  if (minutes === 0) return "+0";
  const sign = minutes < 0 ? "-" : "+";
  const abs = Math.abs(Math.round(minutes));
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  if (m === 0) return `${sign}${h}`;
  return `${sign}${h}:${String(m).padStart(2, "0")}`;
}

export function nearestOffsetToken(minutes: number): string {
  let best = OFFSET_TOKENS[0];
  let bestDiff = Infinity;
  for (const token of OFFSET_TOKENS) {
    const diff = Math.abs(parseOffsetToken(token) - minutes);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = token;
    }
  }
  return best;
}

export function formatOffsetLabel(token: string): string {
  return `UTC${token.replace("-", "\u2212")}`;
}

export function formatTimePill(
  displayOffsetMinutes: number,
  instantMs: number,
  cityLabel?: string
): string {
  const sign = displayOffsetMinutes < 0 ? "\u2212" : "+";
  const abs = Math.abs(Math.round(displayOffsetMinutes));
  const offH = Math.floor(abs / 60);
  const offM = String(abs % 60).padStart(2, "0");
  const p = displayParts(instantMs, displayOffsetMinutes);
  const hh = String(p.hour).padStart(2, "0");
  const mm = String(p.minute).padStart(2, "0");
  const ss = String(p.second).padStart(2, "0");
  const base = `UTC${sign}${offH}:${offM} ${hh}:${mm}:${ss}`;
  if (!cityLabel || cityLabel.toUpperCase() === "UTC") {
    return base;
  }
  return `${cityLabel} ${base}`;
}
