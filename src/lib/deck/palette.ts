import type { Theme } from "@/lib/types";
import type { DeckColor, ThemeToken } from "./types";

type RGB = [number, number, number];

export const parseHex = (hex: string): RGB => {
  let h = hex.replace("#", "").trim();
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const n = parseInt(h.slice(0, 6), 16);
  return Number.isNaN(n) ? [0, 0, 0] : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const toHex = (c: RGB) =>
  "#" + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");

export const mix = (a: string, b: string, amount: number) => {
  const x = parseHex(a);
  const y = parseHex(b);
  return toHex([0, 1, 2].map((i) => x[i] + (y[i] - x[i]) * amount) as RGB);
};

const luminance = (hex: string) => {
  const [r, g, b] = parseHex(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
export const isDark = (hex: string) => luminance(hex) < 0.32;

const best = (bg: string) => (contrast("#ffffff", bg) > contrast("#000000", bg) ? "#ffffff" : "#000000");

/** Nudge a colour towards black or white until it is readable on the background. */
const readable = (color: string, bg: string, min: number, target = best(bg)) => {
  let out = color;
  for (let i = 1; i <= 20 && contrast(out, bg) < min; i++) out = mix(color, target, i / 20);
  return out;
};

export type Palette = Record<ThemeToken, string> & {
  gradient?: string;
  chart: string[];
  heading: { font: string; weight: number; scale: number };
  corners: number;
};

const cache = new Map<string, Palette>();

export const getPalette = (theme: Theme): Palette => {
  const key = `${theme.name}|${theme.slideBackgroundColor}|${theme.accentColor}|${theme.fontColor}|${theme.cardColor}|${theme.headingFont}|${theme.headingWeight}|${theme.headingScale}|${theme.corners}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const bg = theme.slideBackgroundColor;
  // Keep the theme's own text colour unless it is hard to read. White on orange is deliberate.
  const text = contrast(theme.fontColor, bg) >= 3 ? theme.fontColor : readable(theme.fontColor, bg, 7);
  const light = isDark(text) ? "#000000" : "#ffffff";
  const accent = readable(theme.accentColor, bg, Math.min(3.2, contrast(light, bg) * 0.85), light);
  const surface = theme.cardColor ?? mix(bg, text, isDark(bg) ? 0.09 : 0.045);
  const palette: Palette = {
    bg,
    text,
    accent,
    surface,
    muted: readable(readable(mix(text, bg, 0.32), surface, Math.min(4.5, contrast(light, surface) * 0.85), light), bg, Math.min(4.5, contrast(light, bg) * 0.85), light),
    onAccent: contrast("#ffffff", accent) >= 3 ? "#ffffff" : "#111827",
    border: mix(bg, text, 0.16),
    accentSoft: mix(bg, accent, 0.18),
    gradient: theme.gradientBackground,
    corners: theme.corners ?? 1,
    heading: { font: theme.headingFont ?? theme.fontFamily, weight: theme.headingWeight ?? 700, scale: theme.headingScale ?? 1 },
    chart: [
      accent,
      mix(accent, text, 0.45),
      mix(accent, bg, 0.45),
      readable("#f59e0b", bg, 2),
      readable("#10b981", bg, 2),
      readable("#ec4899", bg, 2),
    ],
  };
  cache.set(key, palette);
  return palette;
};

export const resolveColor = (c: DeckColor | undefined, p: Palette): string => {
  if (!c) return p.text;
  if (c === "none") return "transparent";
  return c in p ? (p[c as ThemeToken] as string) : c;
};

export const THEME_TOKENS: { token: ThemeToken; label: string }[] = [
  { token: "text", label: "Text" },
  { token: "muted", label: "Muted" },
  { token: "accent", label: "Accent" },
  { token: "onAccent", label: "On accent" },
  { token: "accentSoft", label: "Soft accent" },
  { token: "surface", label: "Card" },
  { token: "border", label: "Border" },
  { token: "bg", label: "Background" },
];
