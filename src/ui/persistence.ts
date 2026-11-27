import { MARKETS } from "../session/markets";
import { isCityTimeZone, nearestOffsetToken, OFFSET_TOKENS } from "../session/offsets";
import type { MarketId, Settings, ThemeName } from "../session/types";

export type { Settings };

export const STORAGE_KEYS = {
  theme: "wmc.theme",
  utcOffset: "wmc.utcOffset",
  timeZone: "wmc.timeZone",
  miniClocks: "wmc.miniClocks",
} as const;

export interface StorageAdapter {
  load(): Partial<Settings> | null;
  save(s: Settings): void;
}

const VALID_MARKET_IDS = new Set<string>(MARKETS.map((m) => m.id));
const VALID_OFFSETS = new Set<string>(OFFSET_TOKENS);

export function memoryStore(initial: Partial<Settings> | null = null): StorageAdapter {
  let state: Partial<Settings> | null = initial ? { ...initial } : null;
  return {
    load() {
      return state
        ? {
            ...state,
            ...(state.miniClocks ? { miniClocks: [...state.miniClocks] } : {}),
          }
        : null;
    },
    save(s: Settings) {
      state = {
        theme: s.theme,
        utcOffset: s.utcOffset,
        ...(s.timeZone ? { timeZone: s.timeZone } : {}),
        miniClocks: [...s.miniClocks],
      };
    },
  };
}

export function localStorageAdapter(): StorageAdapter {
  let fallback: StorageAdapter | null = null;

  return {
    load(): Partial<Settings> | null {
      if (fallback) return fallback.load();
      try {
        if (typeof window === "undefined" || !window.localStorage) {
          fallback = memoryStore();
          return fallback.load();
        }
        const storage = window.localStorage;
        const partial: Partial<Settings> = {};

        const rawTheme = storage.getItem(STORAGE_KEYS.theme);
        if (rawTheme !== null) {
          partial.theme = rawTheme as ThemeName;
        }

        const rawOffset = storage.getItem(STORAGE_KEYS.utcOffset);
        if (rawOffset !== null) {
          partial.utcOffset = rawOffset;
        }

        const rawTimeZone = storage.getItem(STORAGE_KEYS.timeZone);
        if (rawTimeZone !== null) {
          partial.timeZone = rawTimeZone;
        }

        const rawMini = storage.getItem(STORAGE_KEYS.miniClocks);
        if (rawMini !== null) {
          try {
            const parsed: unknown = JSON.parse(rawMini);
            if (Array.isArray(parsed)) {
              partial.miniClocks = parsed as MarketId[];
            }
          } catch {
            // Malformed mini-clock JSON: drop this key only
          }
        }

        return partial;
      } catch {
        fallback = memoryStore();
        return fallback.load();
      }
    },
    save(s: Settings): void {
      if (fallback) {
        fallback.save(s);
        return;
      }
      try {
        if (typeof window === "undefined" || !window.localStorage) {
          fallback = memoryStore(s);
          return;
        }
        const storage = window.localStorage;
        storage.setItem(STORAGE_KEYS.theme, s.theme);
        if (s.timeZone && isCityTimeZone(s.timeZone)) {
          storage.setItem(STORAGE_KEYS.timeZone, s.timeZone);
          storage.removeItem(STORAGE_KEYS.utcOffset);
        } else {
          storage.removeItem(STORAGE_KEYS.timeZone);
          storage.setItem(STORAGE_KEYS.utcOffset, s.utcOffset);
        }
        storage.setItem(STORAGE_KEYS.miniClocks, JSON.stringify(s.miniClocks));
      } catch {
        fallback = memoryStore(s);
      }
    },
  };
}

export function defaultSettings(browserOffsetMinutes: number): Settings {
  const safeMinutes = Number.isFinite(browserOffsetMinutes) ? browserOffsetMinutes : 0;
  return {
    theme: "light",
    utcOffset: nearestOffsetToken(safeMinutes),
    miniClocks: [],
  };
}

export function loadSettings(adapter: StorageAdapter, browserOffsetMinutes: number): Settings {
  const defaults = defaultSettings(browserOffsetMinutes);
  let raw: Partial<Settings> | null = null;
  try {
    raw = adapter.load();
  } catch {
    return defaults;
  }
  if (!raw || typeof raw !== "object") {
    saveSettings(adapter, defaults);
    return defaults;
  }

  const theme: ThemeName = raw.theme === "light" || raw.theme === "dark" ? raw.theme : defaults.theme;
  const hasSavedTimeZone = typeof raw.timeZone === "string" && isCityTimeZone(raw.timeZone);
  const hasSavedOffset = typeof raw.utcOffset === "string" && VALID_OFFSETS.has(raw.utcOffset);
  const utcOffset: string = hasSavedOffset ? (raw.utcOffset as string) : defaults.utcOffset;

  const miniClocks: MarketId[] = [];
  if (Array.isArray(raw.miniClocks)) {
    const seen = new Set<MarketId>();
    for (const item of raw.miniClocks) {
      if (typeof item === "string" && VALID_MARKET_IDS.has(item) && !seen.has(item as MarketId)) {
        seen.add(item as MarketId);
        miniClocks.push(item as MarketId);
      }
    }
  }

  const resolved: Settings = {
    theme,
    utcOffset,
    ...(hasSavedTimeZone ? { timeZone: raw.timeZone as string } : {}),
    miniClocks,
  };
  const needsStorageCleanup =
    (!hasSavedTimeZone && !hasSavedOffset) ||
    (hasSavedTimeZone && raw.utcOffset !== undefined) ||
    (!hasSavedTimeZone && raw.timeZone !== undefined);
  if (needsStorageCleanup) {
    saveSettings(adapter, resolved);
  }
  return resolved;
}

export function saveSettings(adapter: StorageAdapter, s: Settings): void {
  try {
    adapter.save({
      theme: s.theme,
      utcOffset: s.utcOffset,
      ...(s.timeZone && isCityTimeZone(s.timeZone) ? { timeZone: s.timeZone } : {}),
      miniClocks: [...s.miniClocks],
    });
  } catch {
    // Swallow storage errors per spec §7; never crash or loop
  }
}
