import type { ThemeName } from "../session/types";

export interface ThemeTokens {
  pageBg: string;
  clockGround: string;
  bezel: string;
  bezelNumeral: string;
  grayDisc: string;
  minuteNumeral: string;
  wedgeNumeral: string;
  centreText: string;
  tick: string;
  wedgeTick: string;
  hourMinuteHand: string;
  secondHand: string;
  handOutline: string;
  openArc: string;
  closedArc: string;
  openArcLabel: string;
  closedArcLabel: string;
  overlap: string;
  cityDot: string;
  pillBg: string;
  pillText: string;
  chromeText: string;
  listOpenText: string;
  listClosedText: string;
}

const LIGHT: ThemeTokens = {
  pageBg: "#FFFFFF",
  clockGround: "#FFFFFF",
  bezel: "#1F3A5F",
  bezelNumeral: "#F8FAFC",
  grayDisc: "#F4F7FA",
  minuteNumeral: "#475569",
  wedgeNumeral: "#1E293B",
  centreText: "#1E293B",
  tick: "#64748B",
  wedgeTick: "#1E293B",
  hourMinuteHand: "#1F3A5F",
  secondHand: "#0C4A6E",
  handOutline: "",
  openArc: "#7CC4F2",
  closedArc: "#E3E6EA",
  openArcLabel: "#0F172A",
  closedArcLabel: "#1E293B",
  overlap: "#FDE68A",
  cityDot: "#18C8A0",
  pillBg: "#1F3A5F",
  pillText: "#FFFFFF",
  chromeText: "#1E293B",
  listOpenText: "#0B5CAD",
  listClosedText: "#475569",
};

const DARK: ThemeTokens = {
  pageBg: "#0B1220",
  clockGround: "#0B1220",
  bezel: "#0F1E33",
  bezelNumeral: "#E2E8F0",
  grayDisc: "#111C2E",
  minuteNumeral: "#94A3B8",
  wedgeNumeral: "#0B1220",
  centreText: "#E2E8F0",
  tick: "#64748B",
  wedgeTick: "#0B1220",
  hourMinuteHand: "#F8FAFC",
  secondHand: "#38BDF8",
  handOutline: "#0B1220",
  openArc: "#93D2FA",
  closedArc: "#475060",
  openArcLabel: "#0B1220",
  closedArcLabel: "#F8FAFC",
  overlap: "#FCD34D",
  cityDot: "#18C8A0",
  pillBg: "#162944",
  pillText: "#F8FAFC",
  chromeText: "#E2E8F0",
  listOpenText: "#93D2FA",
  listClosedText: "#94A3B8",
};

export function tokens(theme: ThemeName): ThemeTokens {
  return theme === "dark" ? DARK : LIGHT;
}
