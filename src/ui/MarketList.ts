import { tokens } from "../render/theme";
import { MARKETS } from "../session/markets";
import { isOpen } from "../session/status";
import type { HolidayProvider, MarketId, ThemeName } from "../session/types";

export interface MountMarketListOptions {
  instantMs: number;
  holidays: HolidayProvider;
  theme?: ThemeName;
  initiallyVisible?: boolean;
  toggleHost?: HTMLElement;
}

export interface MarketListHandle {
  setInstant(ms: number): void;
  setTheme(theme: ThemeName): void;
}

export function mountMarketList(root: HTMLElement, opts: MountMarketListOptions): MarketListHandle {
  let visible = Boolean(opts.initiallyVisible);
  let currentInstantMs = opts.instantMs;
  let currentTheme: ThemeName = opts.theme ?? "light";

  const toggleBtn = document.createElement("button");
  toggleBtn.type = "button";
  toggleBtn.className = "wmc-link-btn";
  toggleBtn.setAttribute("data-show-markets-toggle", "true");
  toggleBtn.setAttribute("aria-expanded", String(visible));
  toggleBtn.textContent = "show markets";

  const list = document.createElement("ul");
  list.className = "wmc-market-list";
  list.setAttribute("data-market-list", "true");
  list.hidden = !visible;

  const rowMap = new Map<MarketId, { li: HTMLLIElement; statusSpan: HTMLSpanElement }>();

  for (const m of MARKETS) {
    const li = document.createElement("li");
    li.className = "wmc-market-row";
    li.setAttribute("data-market-row", m.id);

    const nameSpan = document.createElement("span");
    nameSpan.className = "wmc-market-name";
    nameSpan.textContent = m.arcLabel;

    const statusSpan = document.createElement("span");
    statusSpan.className = "wmc-market-status";

    li.append(nameSpan, statusSpan);
    list.appendChild(li);
    rowMap.set(m.id, { li, statusSpan });
  }

  function updateRows(instantMs: number): void {
    currentInstantMs = instantMs;
    const t = tokens(currentTheme);
    for (const m of MARKETS) {
      const entry = rowMap.get(m.id);
      if (!entry) continue;
      const open = isOpen(m, instantMs, opts.holidays);
      entry.li.style.color = open ? t.listOpenText : t.listClosedText;
      entry.li.setAttribute("data-open", String(open));
      entry.statusSpan.textContent = open ? "OPEN" : "CLOSED";
    }
  }

  toggleBtn.addEventListener("click", () => {
    visible = !visible;
    list.hidden = !visible;
    toggleBtn.setAttribute("aria-expanded", String(visible));
  });

  if (opts.toggleHost) {
    opts.toggleHost.appendChild(toggleBtn);
    root.replaceChildren(list);
  } else {
    root.replaceChildren(toggleBtn, list);
  }

  updateRows(opts.instantMs);

  return {
    setInstant(ms: number) {
      updateRows(ms);
    },
    setTheme(theme: ThemeName) {
      currentTheme = theme;
      updateRows(currentInstantMs);
    },
  };
}
