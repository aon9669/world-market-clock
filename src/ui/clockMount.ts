import type { ClockPort } from "../clockPort";
import { renderClockFace } from "../render/ClockFace";
import { tokens } from "../render/theme";
import { MARKETS } from "../session/markets";
import { cityByZone, formatTimePill } from "../session/offsets";
import { zoneUtcOffsetMinutes } from "../session/status";
import type { HolidayProvider, ThemeName } from "../session/types";

export interface MountClockOptions {
  clock: ClockPort;
  displayOffsetMinutes: number;
  displayTimeZone?: string;
  theme: ThemeName;
  holidays: HolidayProvider;
  pillContainer?: HTMLElement;
  onTick?: (instantMs: number) => void;
}

export interface ClockHandle {
  stop(): void;
  update(next: { displayOffsetMinutes: number; displayTimeZone?: string; theme: ThemeName }): void;
}

export function mountClock(root: HTMLElement, opts: MountClockOptions): ClockHandle {
  let currentOffset = opts.displayOffsetMinutes;
  let currentTimeZone = opts.displayTimeZone;
  let currentTheme = opts.theme;
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const faceWrap = document.createElement("div");
  faceWrap.className = "clock-face";

  const pill = document.createElement("div");
  pill.className = "time-pill";
  pill.setAttribute("data-time-pill", "true");

  root.appendChild(faceWrap);
  if (opts.pillContainer) {
    opts.pillContainer.appendChild(pill);
  } else {
    root.appendChild(pill);
  }

  function renderFrame(): number {
    const instantMs = opts.clock.now();
    const t = tokens(currentTheme);
    const city = currentTimeZone ? cityByZone(currentTimeZone) : undefined;
    const effectiveOffset = currentTimeZone
      ? zoneUtcOffsetMinutes(currentTimeZone, instantMs)
      : currentOffset;
    const svg = renderClockFace({
      instantMs,
      displayOffsetMinutes: effectiveOffset,
      theme: currentTheme,
      holidays: opts.holidays,
      markets: MARKETS,
    });
    faceWrap.replaceChildren(svg);
    pill.textContent = formatTimePill(effectiveOffset, instantMs, city?.label);
    pill.style.backgroundColor = t.pillBg;
    pill.style.color = t.pillText;
    opts.onTick?.(instantMs);
    return instantMs;
  }

  function scheduleNext(nowMs: number): void {
    if (stopped) return;
    const rem = ((nowMs % 1000) + 1000) % 1000;
    const delay = Math.max(10, 1000 - rem);
    timer = setTimeout(() => {
      if (stopped) return;
      const nextNow = renderFrame();
      scheduleNext(nextNow);
    }, delay);
  }

  const initialNow = renderFrame();
  scheduleNext(initialNow);

  return {
    stop() {
      stopped = true;
      if (timer !== undefined) {
        clearTimeout(timer);
        timer = undefined;
      }
    },
    update(next) {
      currentOffset = next.displayOffsetMinutes;
      currentTimeZone = next.displayTimeZone;
      currentTheme = next.theme;
      renderFrame();
    },
  };
}
