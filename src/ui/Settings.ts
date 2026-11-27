import { MARKETS } from "../session/markets";
import { CITY_ZONES, formatOffsetLabel, isCityTimeZone, OFFSET_TOKENS } from "../session/offsets";
import type { MarketId, Settings, ThemeName } from "../session/types";
import { saveSettings, type StorageAdapter } from "./persistence";

export type SettingsChangeReason = "timezone" | "theme" | "miniClocks";

export interface MountSettingsOptions {
  settings: Settings;
  store: StorageAdapter;
  onChange(next: Settings, reason?: SettingsChangeReason): void;
}

export interface SettingsHandle {
  sync(next: Settings): void;
  destroy(): void;
}

export interface QuickTimezoneHandle {
  sync(value: string): void;
}

export function activePickerValue(settings: Settings): string {
  return settings.timeZone && isCityTimeZone(settings.timeZone)
    ? settings.timeZone
    : settings.utcOffset;
}

export function applyPickerSelection(current: Settings, value: string): Settings {
  if (isCityTimeZone(value)) {
    return {
      theme: current.theme,
      utcOffset: current.utcOffset,
      timeZone: value,
      miniClocks: [...current.miniClocks],
    };
  }
  return {
    theme: current.theme,
    utcOffset: value,
    miniClocks: [...current.miniClocks],
  };
}

export function populateTimezoneSelect(select: HTMLSelectElement): void {
  select.replaceChildren();

  const citiesGroup = document.createElement("optgroup");
  citiesGroup.label = "Cities";
  for (const city of CITY_ZONES) {
    const option = document.createElement("option");
    option.value = city.ianaTz;
    option.textContent = city.label;
    citiesGroup.appendChild(option);
  }

  const offsetsGroup = document.createElement("optgroup");
  offsetsGroup.label = "UTC offsets";
  for (const tok of OFFSET_TOKENS) {
    const option = document.createElement("option");
    option.value = tok;
    option.textContent = formatOffsetLabel(tok);
    offsetsGroup.appendChild(option);
  }

  select.append(citiesGroup, offsetsGroup);
}

export function mountQuickTimezonePicker(
  root: HTMLElement,
  opts: { value: string; onChange(value: string): void }
): QuickTimezoneHandle {
  const wrap = document.createElement("label");
  wrap.className = "wmc-quick-tz";

  const labelSpan = document.createElement("span");
  labelSpan.className = "wmc-quick-tz-label";
  labelSpan.textContent = "Zone";

  const select = document.createElement("select");
  select.className = "wmc-quick-tz-select";
  select.setAttribute("data-timezone-quick", "true");
  select.setAttribute("aria-label", "Display Time Zone");
  populateTimezoneSelect(select);
  select.value = opts.value;

  select.addEventListener("change", () => {
    opts.onChange(select.value);
  });

  wrap.append(labelSpan, select);
  root.appendChild(wrap);

  return {
    sync(value: string) {
      select.value = value;
    },
  };
}

export function mountSettings(root: HTMLElement, opts: MountSettingsOptions): SettingsHandle {
  let current: Settings = {
    theme: opts.settings.theme,
    utcOffset: opts.settings.utcOffset,
    ...(opts.settings.timeZone ? { timeZone: opts.settings.timeZone } : {}),
    miniClocks: [...opts.settings.miniClocks],
  };

  const container = document.createElement("div");
  container.className = "wmc-settings";

  const bar = document.createElement("div");
  bar.className = "wmc-settings-bar";

  const lightBtn = document.createElement("button");
  lightBtn.type = "button";
  lightBtn.className = "wmc-theme-btn";
  lightBtn.setAttribute("data-theme", "light");
  lightBtn.textContent = "Light";

  const darkBtn = document.createElement("button");
  darkBtn.type = "button";
  darkBtn.className = "wmc-theme-btn";
  darkBtn.setAttribute("data-theme", "dark");
  darkBtn.textContent = "Dark";

  const gearBtn = document.createElement("button");
  gearBtn.type = "button";
  gearBtn.className = "wmc-gear-btn";
  gearBtn.setAttribute("data-settings-toggle", "true");
  gearBtn.setAttribute("aria-label", "Settings");
  gearBtn.setAttribute("aria-expanded", "false");
  gearBtn.innerHTML =
    '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor"><path d="M19.14 12.94c.04-.31.06-.63.06-.94s-.02-.63-.06-.94l2.03-1.58a.5.5 0 0 0 .12-.64l-1.92-3.32a.5.5 0 0 0-.6-.22l-2.39.96a7.03 7.03 0 0 0-1.63-.94l-.36-2.54a.5.5 0 0 0-.49-.42h-3.84a.5.5 0 0 0-.49.42l-.36 2.54c-.58.23-1.13.54-1.63.94l-2.39-.96a.5.5 0 0 0-.6.22L2.7 8.84a.5.5 0 0 0 .12.64l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94L2.82 14.52a.5.5 0 0 0-.12.64l1.92 3.32c.13.22.39.31.6.22l2.39-.96c.5.4 1.05.71 1.63.94l.36 2.54c.04.24.25.42.49.42h3.84c.24 0 .45-.18.49-.42l.36-2.54c.58-.23 1.13-.54 1.63-.94l2.39.96c.22.09.47 0 .6-.22l1.92-3.32a.5.5 0 0 0-.12-.64l-2.03-1.58ZM12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7Z"/></svg>';

  bar.append(gearBtn);

  const panel = document.createElement("div");
  panel.className = "wmc-settings-panel";
  panel.setAttribute("data-settings-panel", "true");
  panel.hidden = true;

  // Timezone picker row
  const tzField = document.createElement("label");
  tzField.className = "wmc-settings-field";
  const tzLabel = document.createElement("span");
  tzLabel.textContent = "Display timezone";
  const select = document.createElement("select");
  select.setAttribute("data-timezone-picker", "true");
  populateTimezoneSelect(select);
  select.value = activePickerValue(current);
  tzField.append(tzLabel, select);

  // Theme picker row inside settings panel (spec §5.6)
  const themeField = document.createElement("div");
  themeField.className = "wmc-settings-field";
  const themeLabel = document.createElement("span");
  themeLabel.textContent = "Clock theme";
  const themeButtons = document.createElement("div");
  themeButtons.className = "wmc-theme-buttons";
  themeButtons.append(lightBtn, darkBtn);
  themeField.append(themeLabel, themeButtons);

  // Mini-clocks section
  const miniSection = document.createElement("fieldset");
  miniSection.className = "wmc-mini-fieldset";
  const legend = document.createElement("legend");
  legend.textContent = "Show market clocks";
  miniSection.appendChild(legend);

  const checkGrid = document.createElement("div");
  checkGrid.className = "wmc-mini-check-grid";
  const checkboxes = new Map<MarketId, HTMLInputElement>();

  for (const m of MARKETS) {
    const lbl = document.createElement("label");
    lbl.className = "wmc-mini-check-item";
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.setAttribute("data-mini-clock", m.id);
    cb.checked = current.miniClocks.includes(m.id);
    cb.addEventListener("change", () => {
      const nextMini = cb.checked
        ? current.miniClocks.includes(m.id)
          ? [...current.miniClocks]
          : [...current.miniClocks, m.id]
        : current.miniClocks.filter((id) => id !== m.id);
      applyNext({ ...current, miniClocks: nextMini }, "miniClocks");
    });
    checkboxes.set(m.id, cb);
    const span = document.createElement("span");
    span.textContent = m.city;
    lbl.append(cb, span);
    checkGrid.appendChild(lbl);
  }
  miniSection.appendChild(checkGrid);

  panel.append(tzField, themeField, miniSection);
  container.append(bar, panel);
  root.replaceChildren(container);

  function cloneSettings(s: Settings): Settings {
    return {
      theme: s.theme,
      utcOffset: s.utcOffset,
      ...(s.timeZone && isCityTimeZone(s.timeZone) ? { timeZone: s.timeZone } : {}),
      miniClocks: [...s.miniClocks],
    };
  }

  function renderControls(): void {
    select.value = activePickerValue(current);
    lightBtn.setAttribute("aria-pressed", String(current.theme === "light"));
    darkBtn.setAttribute("aria-pressed", String(current.theme === "dark"));
    lightBtn.classList.toggle("is-active", current.theme === "light");
    darkBtn.classList.toggle("is-active", current.theme === "dark");
    for (const [id, cb] of checkboxes) {
      cb.checked = current.miniClocks.includes(id);
    }
  }

  function applyNext(next: Settings, reason?: SettingsChangeReason): void {
    current = cloneSettings(next);
    renderControls();
    saveSettings(opts.store, current);
    opts.onChange(cloneSettings(current), reason);
  }

  function setTheme(theme: ThemeName): void {
    if (current.theme === theme) {
      saveSettings(opts.store, current);
      opts.onChange(cloneSettings(current), "theme");
      return;
    }
    applyNext({ ...current, theme }, "theme");
  }

  function closePanel(restoreFocus = false): void {
    if (!panel.hidden) {
      panel.hidden = true;
      gearBtn.setAttribute("aria-expanded", "false");
      if (restoreFocus) {
        gearBtn.focus();
      }
    }
  }

  select.addEventListener("change", () => {
    applyNext(applyPickerSelection(current, select.value), "timezone");
    closePanel(true);
  });

  lightBtn.addEventListener("click", () => setTheme("light"));
  darkBtn.addEventListener("click", () => setTheme("dark"));

  gearBtn.addEventListener("click", () => {
    panel.hidden = !panel.hidden;
    gearBtn.setAttribute("aria-expanded", String(!panel.hidden));
  });

  const onDocClick = (e: MouseEvent): void => {
    if (panel.hidden) return;
    const target = e.target as Node | null;
    if (target && container.contains(target)) return;
    const hadFocus = container.contains(document.activeElement);
    closePanel(hadFocus);
  };

  const onDocKeyDown = (e: KeyboardEvent): void => {
    if (panel.hidden) return;
    if (e.key === "Escape") {
      const hadFocus = container.contains(document.activeElement);
      closePanel(hadFocus);
    }
  };

  if (typeof document !== "undefined") {
    document.addEventListener("click", onDocClick);
    document.addEventListener("keydown", onDocKeyDown);
  }

  renderControls();

  return {
    sync(next: Settings) {
      current = cloneSettings(next);
      renderControls();
    },
    destroy() {
      if (typeof document !== "undefined") {
        document.removeEventListener("click", onDocClick);
        document.removeEventListener("keydown", onDocKeyDown);
      }
    },
  };
}
