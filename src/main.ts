import { mountApp } from "./app";
import { fixedClock, systemNow } from "./clockPort";
import { OFFSET_TOKENS } from "./session/offsets";
import type { Settings } from "./session/types";
import { localStorageAdapter } from "./ui/persistence";
import "./styles.css";

declare global {
  interface Window {
    __WMC_FIXED_NOW?: number;
  }
}

const root = document.getElementById("app");
if (root) {
  const fixedNow =
    typeof window !== "undefined" &&
    typeof window.__WMC_FIXED_NOW === "number" &&
    Number.isFinite(window.__WMC_FIXED_NOW)
      ? window.__WMC_FIXED_NOW
      : undefined;

  const clock = fixedNow !== undefined ? fixedClock(fixedNow) : { now: systemNow };

  const initialSettings: Partial<Settings> = {};
  if (typeof window !== "undefined" && window.location?.search) {
    const params = new URLSearchParams(window.location.search);
    const offset = params.get("offset");
    if (offset && OFFSET_TOKENS.includes(offset)) {
      initialSettings.utcOffset = offset;
    }
    const theme = params.get("theme");
    if (theme === "light" || theme === "dark") {
      initialSettings.theme = theme;
    }
  }

  mountApp(root, {
    clock,
    store: localStorageAdapter(),
    initialSettings,
  });
}
