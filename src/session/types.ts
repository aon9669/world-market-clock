export type MarketId =
  | "wellington"
  | "sydney"
  | "tokyo"
  | "singapore"
  | "shanghai"
  | "hongkong"
  | "mumbai"
  | "dubai"
  | "moscow"
  | "riyadh"
  | "johannesburg"
  | "zurich"
  | "frankfurt"
  | "london"
  | "saopaulo"
  | "newyork"
  | "toronto"
  | "chicago";

export interface LocalYmd {
  year: number;
  month: number; // 1–12
  day: number;
}

export interface HolidayProvider {
  isHoliday(marketId: MarketId, localDate: LocalYmd): boolean;
  yearsCovered(): readonly number[];
}

export interface Ring {
  inner: number;
  outer: number;
}

export interface Market {
  id: MarketId;
  city: string;
  venueLabel: string;
  arcLabel: string;
  ianaTz: string;
  standardOffsetMinutes?: number;
  openSeconds: number;
  closeSeconds: number;
  weekend: readonly number[]; // 0 = Sunday … 6 = Saturday
  ring: Ring;
  hasDot: boolean;
}

export type ThemeName = "light" | "dark";

export interface CityZone {
  label: string;
  ianaTz: string;
}

export interface Settings {
  theme: ThemeName;
  utcOffset: string; // token such as "+7" or "+5:30"
  timeZone?: string; // optional IANA zone id (takes precedence over utcOffset when present)
  miniClocks: MarketId[];
}

export type OverlapZone = 1 | 2 | 3 | 4 | 5;
