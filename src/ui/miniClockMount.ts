import { renderMiniClock } from "../render/MiniClock";
import { marketById } from "../session/markets";
import type { HolidayProvider, MarketId, ThemeName } from "../session/types";

export interface MountMiniClocksOptions {
  ids: MarketId[];
  instantMs: number;
  theme: ThemeName;
  holidays: HolidayProvider;
  onRemove?: (id: MarketId) => void;
  onClearAll?: () => void;
}

export function mountMiniClocks(root: HTMLElement, opts: MountMiniClocksOptions): void {
  if (opts.ids.length === 0) {
    root.replaceChildren();
    return;
  }

  let wrap = root.querySelector(".wmc-mini-clocks-row") as HTMLElement | null;
  if (!wrap) {
    root.replaceChildren();
    wrap = document.createElement("div");
    wrap.className = "wmc-mini-clocks-row";
    root.appendChild(wrap);
  }

  const wanted = new Set<string>(opts.ids);
  for (const child of [...wrap.querySelectorAll("[data-mini-clock-card]")]) {
    const cardId = child.getAttribute("data-mini-clock-card") ?? "";
    if (!wanted.has(cardId)) {
      child.remove();
    }
  }

  for (let i = 0; i < opts.ids.length; i++) {
    const id = opts.ids[i];
    const market = marketById(id);
    let card = wrap.querySelector(`[data-mini-clock-card="${id}"]`) as HTMLElement | null;

    if (!card) {
      card = document.createElement("div");
      card.className = "wmc-mini-clock-card";
      card.setAttribute("data-mini-clock-card", id);

      if (opts.onRemove) {
        const removeBtn = document.createElement("button");
        removeBtn.type = "button";
        removeBtn.className = "wmc-mini-remove-btn";
        removeBtn.setAttribute("aria-label", `Hide ${market.city} clock`);
        removeBtn.textContent = "×";
        removeBtn.addEventListener("click", () => opts.onRemove?.(id));
        card.appendChild(removeBtn);
      }
    }

    const svg = renderMiniClock({
      market,
      instantMs: opts.instantMs,
      theme: opts.theme,
      holidays: opts.holidays,
    });

    const existingSvg = card.querySelector("svg[data-mini-clock]");
    if (existingSvg) {
      existingSvg.replaceWith(svg);
    } else {
      card.appendChild(svg);
    }

    if (wrap.children[i] !== card) {
      wrap.insertBefore(card, wrap.children[i] ?? null);
    }
  }

  const wantClear = Boolean(opts.onClearAll && opts.ids.length > 1);
  const existingClear = root.querySelector(".wmc-mini-clear-btn") as HTMLButtonElement | null;
  if (wantClear && !existingClear) {
    const clearBtn = document.createElement("button");
    clearBtn.type = "button";
    clearBtn.className = "wmc-link-btn wmc-mini-clear-btn";
    clearBtn.textContent = "clear mini clocks";
    clearBtn.addEventListener("click", () => opts.onClearAll?.());
    root.appendChild(clearBtn);
  } else if (!wantClear && existingClear) {
    existingClear.remove();
  }
}
