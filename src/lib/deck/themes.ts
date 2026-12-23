import type { Theme } from "@/lib/types";
import { themes as classicThemes } from "@/lib/constants";

const make = (
  name: string, mood: string, type: Theme["type"],
  colors: { bg: string; text: string; accent: string; card?: string; gradient?: string },
  fonts: { heading: string; body: string; weight?: number; scale?: number }
): Theme => ({
  name, mood, type,
  fontFamily: `'${fonts.body}', sans-serif`,
  headingFont: `'${fonts.heading}', ${["Fraunces", "Playfair Display", "Lora"].includes(fonts.heading) ? "serif" : "sans-serif"}`,
  headingWeight: fonts.weight ?? 700,
  headingScale: fonts.scale,
  fontColor: colors.text,
  backgroundColor: colors.bg,
  slideBackgroundColor: colors.bg,
  accentColor: colors.accent,
  cardColor: colors.card,
  gradientBackground: colors.gradient,
});

/** Designed themes: each pairs a heading and a body font with a tuned palette. */
export const featuredThemes: Theme[] = [
  make("Porcelain", "Crisp and modern", "light",
    { bg: "#ffffff", text: "#0f172a", accent: "#2f5bea", card: "#f5f7fc" }, { heading: "Plus Jakarta Sans", body: "Inter" }),
  make("Ivory Editorial", "Warm magazine style", "light",
    { bg: "#faf6ef", text: "#2a211a", accent: "#b4532a", card: "#fffdf9" }, { heading: "Fraunces", body: "DM Sans", weight: 600 }),
  make("Aurora Night", "Futuristic and bold", "dark",
    { bg: "#0b1020", text: "#f1f4ff", accent: "#8b9cff", card: "#171d33", gradient: "linear-gradient(135deg, #0b1020 0%, #12183a 58%, #2a1f5c 100%)" }, { heading: "Sora", body: "Inter", weight: 600, scale: 0.94 }),
  make("Emerald Boardroom", "Elegant and confident", "dark",
    { bg: "#0c211b", text: "#f4f1e6", accent: "#d9b36c", card: "#15302a", gradient: "linear-gradient(140deg, #0a1c17 0%, #123228 100%)" }, { heading: "Playfair Display", body: "Inter" }),
  make("Glacier", "Clear and trustworthy", "light",
    { bg: "#f1f6fa", text: "#10263b", accent: "#0b78a5", card: "#ffffff", gradient: "linear-gradient(160deg, #f8fbfd 0%, #e6f0f7 100%)" }, { heading: "Manrope", body: "Inter" }),
  make("Obsidian Gold", "Luxury and premium", "dark",
    { bg: "#121214", text: "#f6f3ec", accent: "#e0b65a", card: "#1e1e22" }, { heading: "Fraunces", body: "DM Sans", weight: 600 }),
  make("Lavender Mist", "Soft and creative", "light",
    { bg: "#f6f4fd", text: "#261f45", accent: "#6d4fe0", card: "#ffffff", gradient: "linear-gradient(150deg, #fbfaff 0%, #ebe6fb 100%)" }, { heading: "Plus Jakarta Sans", body: "DM Sans" }),
  make("Deep Ocean", "Calm and technical", "dark",
    { bg: "#06212e", text: "#e9f6f8", accent: "#46d3cb", card: "#0f3242", gradient: "linear-gradient(145deg, #051b27 0%, #0a3346 100%)" }, { heading: "Outfit", body: "Inter", weight: 600 }),
  make("Sage Garden", "Natural and calm", "light",
    { bg: "#f3f6ee", text: "#233025", accent: "#467349", card: "#ffffff" }, { heading: "Lora", body: "DM Sans" }),
  make("Swiss Press", "Sharp and graphic", "light",
    { bg: "#f7f7f4", text: "#121212", accent: "#dc2f1b", card: "#ffffff" }, { heading: "Space Grotesk", body: "Inter" }),
  make("Midnight Violet", "Vivid and energetic", "dark",
    { bg: "#150f26", text: "#f6f1ff", accent: "#c58bfd", card: "#231a3b", gradient: "linear-gradient(135deg, #130d22 0%, #2c1650 100%)" }, { heading: "Space Grotesk", body: "Inter" }),
  make("Sunset Studio", "Friendly and bright", "light",
    { bg: "#fff5ec", text: "#33203a", accent: "#d64f27", card: "#ffffff", gradient: "linear-gradient(150deg, #fffaf4 0%, #ffe8d8 100%)" }, { heading: "Outfit", body: "DM Sans" }),
  make("Rose Quartz", "Refined and gentle", "light",
    { bg: "#fdf5f5", text: "#3b1f2b", accent: "#c13a63", card: "#ffffff" }, { heading: "Playfair Display", body: "DM Sans" }),
  make("Graphite", "Focused and minimal", "dark",
    { bg: "#1a1c20", text: "#f3f4f6", accent: "#5ea0ff", card: "#26292f" }, { heading: "Manrope", body: "Inter" }),
];

export { classicThemes };
/** Every theme, best first. */
export const allThemes: Theme[] = [...featuredThemes, ...classicThemes];

/** Decks store only the theme name. Unknown names keep the look they always had. */
export const themeByName = (name?: string | null): Theme => allThemes.find((t) => t.name === name) ?? classicThemes[0];
