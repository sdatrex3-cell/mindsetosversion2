import type { ColorKey } from "./types";

export const colorVar = (c: ColorKey | undefined | null) => `var(--${c || "gray"})`;

export const COLOR_NAMES: Record<ColorKey, string> = {
  blue: "Blue",
  green: "Green",
  orange: "Orange",
  red: "Red",
  purple: "Purple",
  pink: "Pink",
  teal: "Teal",
  indigo: "Indigo",
  yellow: "Yellow",
  gray: "Graphite",
};

/** Translucent tint of a system color, e.g. for chips. */
export const tint = (c: ColorKey | undefined | null, pct = 16) => `color-mix(in srgb, ${colorVar(c)} ${pct}%, transparent)`;
