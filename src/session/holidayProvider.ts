import type { HolidayProvider, LocalYmd, MarketId } from "./types";
import raw from "./holidays.json";

type HolidayFile = Record<string, Partial<Record<MarketId, string[]>>>;

function ymdKey(d: LocalYmd): string {
  const mo = String(d.month).padStart(2, "0");
  const day = String(d.day).padStart(2, "0");
  return `${d.year}-${mo}-${day}`;
}

export class StaticHolidayProvider implements HolidayProvider {
  private readonly years: number[];
  private readonly sets: Map<number, Map<MarketId, Set<string>>>;
  private readonly warnedYears = new Set<number>();

  constructor(data: HolidayFile) {
    this.sets = new Map();
    this.years = Object.keys(data)
      .map(Number)
      .filter((y) => Number.isInteger(y))
      .sort((a, b) => a - b);
    for (const year of this.years) {
      const byMarket = new Map<MarketId, Set<string>>();
      const block = data[String(year)] ?? {};
      for (const [id, dates] of Object.entries(block)) {
        byMarket.set(id as MarketId, new Set(dates ?? []));
      }
      this.sets.set(year, byMarket);
    }
  }

  yearsCovered(): readonly number[] {
    return this.years;
  }

  isHoliday(marketId: MarketId, localDate: LocalYmd): boolean {
    const yearMap = this.sets.get(localDate.year);
    if (!yearMap) {
      if (this.years.length > 0 && !this.warnedYears.has(localDate.year)) {
        this.warnedYears.add(localDate.year);
        console.warn(`World Market Clock: holiday data does not cover year ${localDate.year}; using regular session hours and weekends.`);
      }
      return false;
    }
    return yearMap.get(marketId)?.has(ymdKey(localDate)) ?? false;
  }
}

export const defaultHolidays = new StaticHolidayProvider(raw as HolidayFile);
