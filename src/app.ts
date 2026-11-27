import { systemNow, type ClockPort } from "./clockPort";
import { tokens } from "./render/theme";
import { defaultHolidays } from "./session/holidayProvider";
import { isCityTimeZone, OFFSET_TOKENS, parseOffsetToken } from "./session/offsets";
import type { HolidayProvider, MarketId, Settings } from "./session/types";
import { mountClock } from "./ui/clockMount";
import { mountHowItWorks } from "./ui/HowItWorks";
import { mountMarketList } from "./ui/MarketList";
import { mountMiniClocks } from "./ui/miniClockMount";
import {
  loadSettings,
  localStorageAdapter,
  memoryStore,
  saveSettings,
  type StorageAdapter,
} from "./ui/persistence";
import {
  activePickerValue,
  applyPickerSelection,
  mountQuickTimezonePicker,
  mountSettings,
} from "./ui/Settings";

export interface MountAppOptions {
  clock?: ClockPort;
  store?: StorageAdapter;
  holidays?: HolidayProvider;
  displayOffsetMinutes?: number;
  initialSettings?: Partial<Settings>;
}

export interface AppHandle {
  stop(): void;
}

export function mountApp(root: HTMLElement, opts: MountAppOptions = {}): AppHandle {
  const clock: ClockPort = opts.clock ?? { now: systemNow };
  const holidays: HolidayProvider = opts.holidays ?? defaultHolidays;

  let store: StorageAdapter;
  try {
    store = opts.store ?? localStorageAdapter();
  } catch {
    store = memoryStore();
  }

  const nowMs = clock.now();
  const browserOffsetMinutes =
    opts.displayOffsetMinutes !== undefined
      ? opts.displayOffsetMinutes
      : -new Date(nowMs).getTimezoneOffset();

  let currentSettings = loadSettings(store, browserOffsetMinutes);
  let persistedTzState: { utcOffset: string; timeZone?: string } = {
    utcOffset: currentSettings.utcOffset,
    ...(currentSettings.timeZone ? { timeZone: currentSettings.timeZone } : {}),
  };
  let hasTransientOffsetOverride = false;

  if (opts.initialSettings) {
    if (opts.initialSettings.theme === "light" || opts.initialSettings.theme === "dark") {
      currentSettings.theme = opts.initialSettings.theme;
    }
    if (
      typeof opts.initialSettings.utcOffset === "string" &&
      OFFSET_TOKENS.includes(opts.initialSettings.utcOffset)
    ) {
      currentSettings.utcOffset = opts.initialSettings.utcOffset;
      delete currentSettings.timeZone;
      hasTransientOffsetOverride = true;
    }
    if (
      typeof opts.initialSettings.timeZone === "string" &&
      isCityTimeZone(opts.initialSettings.timeZone)
    ) {
      currentSettings.timeZone = opts.initialSettings.timeZone;
      hasTransientOffsetOverride = false;
      persistedTzState = {
        utcOffset: currentSettings.utcOffset,
        timeZone: currentSettings.timeZone,
      };
    }
    if (Array.isArray(opts.initialSettings.miniClocks)) {
      currentSettings.miniClocks = [...opts.initialSettings.miniClocks];
    }
  }

  function settingsForStorage(s: Settings): Settings {
    if (!hasTransientOffsetOverride) {
      return s;
    }
    return {
      theme: s.theme,
      utcOffset: persistedTzState.utcOffset,
      ...(persistedTzState.timeZone ? { timeZone: persistedTzState.timeZone } : {}),
      miniClocks: [...s.miniClocks],
    };
  }

  const sessionStore: StorageAdapter = {
    load: () => store.load(),
    save: (s: Settings) => store.save(settingsForStorage(s)),
  };

  const shell = document.createElement("main");
  shell.className = "wmc-shell";

  // Top header: title + settings gear/theme
  const header = document.createElement("header");
  header.className = "wmc-header";

  const title = document.createElement("h1");
  title.className = "wmc-title";
  title.textContent = "World Market Clock";

  const settingsHost = document.createElement("div");
  settingsHost.className = "wmc-settings-host";

  header.append(title, settingsHost);

  // Mini clocks wrapping row (above main clock when selected)
  const miniZone = document.createElement("section");
  miniZone.className = "wmc-mini-zone";
  miniZone.setAttribute("aria-label", "Selected market clocks");

  // Main clock column
  const clockColumn = document.createElement("section");
  clockColumn.className = "wmc-clock-column";

  // Bottom bar under the face: show markets · time pill · How it works
  const bottomRow = document.createElement("div");
  bottomRow.className = "wmc-bottom-row";
  const leftSlot = document.createElement("div");
  leftSlot.className = "wmc-bottom-slot wmc-bottom-left";
  const centreSlot = document.createElement("div");
  centreSlot.className = "wmc-bottom-slot wmc-bottom-centre";
  const rightSlot = document.createElement("div");
  rightSlot.className = "wmc-bottom-slot wmc-bottom-right";
  bottomRow.append(leftSlot, centreSlot, rightSlot);

  // Collapsible drawers below bottom row
  const listDrawer = document.createElement("div");
  listDrawer.className = "wmc-drawer-host";
  const howDrawer = document.createElement("div");
  howDrawer.className = "wmc-drawer-host";

  shell.append(header, miniZone, clockColumn, bottomRow, listDrawer, howDrawer);
  root.replaceChildren(shell);

  const marketList = mountMarketList(listDrawer, {
    instantMs: nowMs,
    holidays,
    theme: currentSettings.theme,
    initiallyVisible: false,
    toggleHost: leftSlot,
  });

  mountHowItWorks(howDrawer, {
    initiallyVisible: false,
    toggleHost: rightSlot,
  });

  function renderMini(instantMs: number): void {
    mountMiniClocks(miniZone, {
      ids: currentSettings.miniClocks,
      instantMs,
      theme: currentSettings.theme,
      holidays,
      onRemove(id: MarketId) {
        const next: Settings = {
          ...currentSettings,
          miniClocks: currentSettings.miniClocks.filter((mId) => mId !== id),
        };
        applySettings(next, true);
      },
      onClearAll() {
        const next: Settings = { ...currentSettings, miniClocks: [] };
        applySettings(next, true);
      },
    });
  }

  const clockHandle = mountClock(clockColumn, {
    clock,
    displayOffsetMinutes: parseOffsetToken(currentSettings.utcOffset),
    displayTimeZone: currentSettings.timeZone,
    theme: currentSettings.theme,
    holidays,
    pillContainer: centreSlot,
    onTick(tickMs) {
      marketList.setInstant(tickMs);
      if (currentSettings.miniClocks.length > 0) {
        renderMini(tickMs);
      }
    },
  });

  const quickTzHandle = mountQuickTimezonePicker(centreSlot, {
    value: activePickerValue(currentSettings),
    onChange(nextSelection) {
      hasTransientOffsetOverride = false;
      const next = applyPickerSelection(currentSettings, nextSelection);
      persistedTzState = {
        utcOffset: next.utcOffset,
        ...(next.timeZone ? { timeZone: next.timeZone } : {}),
      };
      applySettings(next, true);
    },
  });

  const settingsHandle = mountSettings(settingsHost, {
    settings: currentSettings,
    store: sessionStore,
    onChange(next, reason) {
      if (reason === "timezone") {
        hasTransientOffsetOverride = false;
        persistedTzState = {
          utcOffset: next.utcOffset,
          ...(next.timeZone ? { timeZone: next.timeZone } : {}),
        };
        saveSettings(sessionStore, next);
      }
      applySettings(next, false);
    },
  });

  function syncPageTheme(): void {
    const t = tokens(currentSettings.theme);
    shell.setAttribute("data-theme-mode", currentSettings.theme);
    if (typeof document !== "undefined" && document.body) {
      document.body.style.backgroundColor = t.pageBg;
      document.body.style.color = t.chromeText;
    }
  }

  function applySettings(next: Settings, persistAndSyncSettings: boolean): void {
    currentSettings = {
      theme: next.theme,
      utcOffset: next.utcOffset,
      ...(next.timeZone && isCityTimeZone(next.timeZone) ? { timeZone: next.timeZone } : {}),
      miniClocks: [...next.miniClocks],
    };
    if (persistAndSyncSettings) {
      saveSettings(sessionStore, currentSettings);
      settingsHandle.sync(currentSettings);
    }
    quickTzHandle.sync(activePickerValue(currentSettings));
    syncPageTheme();
    clockHandle.update({
      displayOffsetMinutes: parseOffsetToken(currentSettings.utcOffset),
      displayTimeZone: currentSettings.timeZone,
      theme: currentSettings.theme,
    });
    const instantMs = clock.now();
    marketList.setTheme(currentSettings.theme);
    marketList.setInstant(instantMs);
    renderMini(instantMs);
  }

  syncPageTheme();
  renderMini(nowMs);

  return {
    stop() {
      clockHandle.stop();
      settingsHandle.destroy();
    },
  };
}
