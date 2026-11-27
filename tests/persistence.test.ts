import { describe, expect, it, vi } from "vitest";
import {
  defaultSettings,
  loadSettings,
  localStorageAdapter,
  memoryStore,
  saveSettings,
  STORAGE_KEYS,
} from "../src/ui/persistence";
import { OFFSET_TOKENS } from "../src/session/offsets";
import type { Settings, StorageAdapter } from "../src/ui/persistence";

describe("settings persistence", () => {
  it("defaults to light theme, no mini clocks, and the nearest listed offset", () => {
    const s = defaultSettings(7 * 60);
    expect(s.theme).toBe("light");
    expect(s.miniClocks).toEqual([]);
    expect(s.utcOffset).toBe("+7");
    expect(OFFSET_TOKENS).toContain(s.utcOffset);
    expect(defaultSettings(5 * 60 + 20).utcOffset).toBe("+5:30");
    expect(STORAGE_KEYS).toEqual({
      theme: "wmc.theme",
      utcOffset: "wmc.utcOffset",
      timeZone: "wmc.timeZone",
      miniClocks: "wmc.miniClocks",
    });
  });

  it("round-trips theme, offset, and mini-clock ids through the memory adapter", () => {
    const store = memoryStore();
    const value: Settings = { theme: "dark", utcOffset: "+0", miniClocks: ["london", "tokyo"] };
    saveSettings(store, value);
    expect(loadSettings(store, 7 * 60)).toEqual(value);
  });

  it("ignores malformed values and unknown market ids, and does not throw when save fails", () => {
    const store: StorageAdapter = {
      load: () =>
        ({
          theme: "neon" as unknown as Settings["theme"],
          utcOffset: "Mars",
          miniClocks: ["london", "atlantis" as unknown as Settings["miniClocks"][number]],
        }) as Partial<Settings>,
      save: () => {
        throw new Error("quota");
      },
    };
    const loaded = loadSettings(store, 7 * 60);
    expect(loaded.theme).toBe("light");
    expect(loaded.utcOffset).toBe("+7");
    expect(loaded.miniClocks).toEqual(["london"]);
    expect(() => saveSettings(store, loaded)).not.toThrow();
  });

  it("M18: throwing localStorage switches to memory fallback once without repeating failed storage calls", () => {
    let attempts = 0;
    const getSpy = vi.spyOn(window.localStorage, "getItem").mockImplementation(() => {
      attempts++;
      throw new Error("denied");
    });
    const setSpy = vi.spyOn(window.localStorage, "setItem").mockImplementation(() => {
      attempts++;
      throw new Error("denied");
    });
    try {
      const adapter = localStorageAdapter();
      expect(loadSettings(adapter, 7 * 60).utcOffset).toBe("+7");
      saveSettings(adapter, { theme: "dark", utcOffset: "+0", miniClocks: ["tokyo"] });
      saveSettings(adapter, { theme: "light", utcOffset: "+1", miniClocks: [] });
      expect(loadSettings(adapter, 7 * 60)).toEqual({
        theme: "light",
        utcOffset: "+1",
        miniClocks: [],
      });
      expect(attempts).toBe(1);
    } finally {
      getSpy.mockRestore();
      setSpy.mockRestore();
    }
  });

  it("saves the default utcOffset on first visit so a subsequent viewer DST change does not shift it", () => {
    const store = memoryStore();
    expect(store.load()).toBeNull();
    const visit1 = loadSettings(store, -240);
    expect(visit1.utcOffset).toBe("-4");
    expect(store.load()?.utcOffset).toBe("-4");

    const visit2AfterDst = loadSettings(store, -300);
    expect(visit2AfterDst.utcOffset).toBe("-4");
    expect(visit2AfterDst.timeZone).toBeUndefined();
  });

  it("exclusively activates wmc.timeZone or wmc.utcOffset, giving wmc.timeZone precedence and ignoring invalid zones", () => {
    window.localStorage.clear();
    try {
      const adapter = localStorageAdapter();

      // Picking a city stores wmc.timeZone and clears wmc.utcOffset
      saveSettings(adapter, {
        theme: "light",
        utcOffset: "+7",
        timeZone: "America/New_York",
        miniClocks: [],
      });
      expect(window.localStorage.getItem(STORAGE_KEYS.timeZone)).toBe("America/New_York");
      expect(window.localStorage.getItem(STORAGE_KEYS.utcOffset)).toBeNull();
      expect(loadSettings(adapter, 0).timeZone).toBe("America/New_York");

      // N4: Even if both keys exist in localStorage, loadSettings resolves to wmc.timeZone AND removes stale wmc.utcOffset
      window.localStorage.setItem(STORAGE_KEYS.utcOffset, "-8");
      const bothLoaded = loadSettings(adapter, 0);
      expect(bothLoaded.timeZone).toBe("America/New_York");
      expect(window.localStorage.getItem(STORAGE_KEYS.timeZone)).toBe("America/New_York");
      expect(window.localStorage.getItem(STORAGE_KEYS.utcOffset)).toBeNull();

      // Picking a fixed offset removes wmc.timeZone and stores wmc.utcOffset
      saveSettings(adapter, {
        theme: "light",
        utcOffset: "-5",
        miniClocks: [],
      });
      expect(window.localStorage.getItem(STORAGE_KEYS.timeZone)).toBeNull();
      expect(window.localStorage.getItem(STORAGE_KEYS.utcOffset)).toBe("-5");
      const offsetLoaded = loadSettings(adapter, 0);
      expect(offsetLoaded.timeZone).toBeUndefined();
      expect(offsetLoaded.utcOffset).toBe("-5");

      // N4: Malformed wmc.timeZone falls back to saved/default offset AND cleans junk wmc.timeZone from storage
      window.localStorage.setItem(STORAGE_KEYS.timeZone, "Mars/Olympus");
      const fallbackLoaded = loadSettings(adapter, 0);
      expect(fallbackLoaded.timeZone).toBeUndefined();
      expect(fallbackLoaded.utcOffset).toBe("-5");
      expect(window.localStorage.getItem(STORAGE_KEYS.timeZone)).toBeNull();
      expect(window.localStorage.getItem(STORAGE_KEYS.utcOffset)).toBe("-5");
    } finally {
      window.localStorage.clear();
    }
  });
});
