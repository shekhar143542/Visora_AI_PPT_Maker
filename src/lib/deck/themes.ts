import type { Theme } from "@/lib/types";
import { themes as classicThemes } from "@/lib/constants";

const SERIF = ["Fraunces", "Playfair Display", "Lora", "Cormorant Garamond", "DM Serif Display", "Newsreader", "Bitter", "Crimson Pro"];

const make = (
  name: string, mood: string, type: Theme["type"],
  colors: { bg: string; text: string; accent: string; card?: string; gradient?: string },
  fonts: { heading: string; body: string; weight?: number; scale?: number },
  style: Pick<Theme, "decor" | "corners" | "collection"> = {}
): Theme => ({
  name, mood, type,
  fontFamily: `'${fonts.body}', ${SERIF.includes(fonts.body) ? "serif" : "sans-serif"}`,
  headingFont: `'${fonts.heading}', ${SERIF.includes(fonts.heading) ? "serif" : "sans-serif"}`,
  headingWeight: fonts.weight ?? 700,
  headingScale: fonts.scale,
  fontColor: colors.text,
  backgroundColor: colors.bg,
  slideBackgroundColor: colors.bg,
  accentColor: colors.accent,
  cardColor: colors.card,
  gradientBackground: colors.gradient,
  collection: "Signature",
  ...style,
});

/** Each theme pairs a heading and a body font with a tuned palette, corner style and artwork. */
const signature: Theme[] = [
  make("Porcelain", "Crisp and modern", "light",
    { bg: "#ffffff", text: "#0f172a", accent: "#2f5bea", card: "#f5f7fc" }, { heading: "Plus Jakarta Sans", body: "Inter" }),
  make("Ivory Editorial", "Warm magazine style", "light",
    { bg: "#faf6ef", text: "#2a211a", accent: "#b4532a", card: "#fffdf9" }, { heading: "Fraunces", body: "DM Sans", weight: 600 }),
  make("Aurora Night", "Futuristic and bold", "dark",
    { bg: "#0b1020", text: "#f1f4ff", accent: "#8b9cff", card: "#171d33", gradient: "linear-gradient(135deg, #0b1020 0%, #12183a 58%, #2a1f5c 100%)" }, { heading: "Sora", body: "Inter", weight: 600, scale: 0.94 }, { decor: "glow" }),
  make("Emerald Boardroom", "Elegant and confident", "dark",
    { bg: "#0c211b", text: "#f4f1e6", accent: "#d9b36c", card: "#15302a", gradient: "linear-gradient(140deg, #0a1c17 0%, #123228 100%)" }, { heading: "Playfair Display", body: "Inter" }, { decor: "deco" }),
  make("Glacier", "Clear and trustworthy", "light",
    { bg: "#f1f6fa", text: "#10263b", accent: "#0b78a5", card: "#ffffff", gradient: "linear-gradient(160deg, #f8fbfd 0%, #e6f0f7 100%)" }, { heading: "Manrope", body: "Inter" }, { decor: "topo" }),
  make("Obsidian Gold", "Luxury and premium", "dark",
    { bg: "#121214", text: "#f6f3ec", accent: "#e0b65a", card: "#1e1e22" }, { heading: "Fraunces", body: "DM Sans", weight: 600 }, { decor: "rings" }),
  make("Lavender Mist", "Soft and creative", "light",
    { bg: "#f6f4fd", text: "#261f45", accent: "#6d4fe0", card: "#ffffff", gradient: "linear-gradient(150deg, #fbfaff 0%, #ebe6fb 100%)" }, { heading: "Plus Jakarta Sans", body: "DM Sans" }, { decor: "blobs" }),
  make("Deep Ocean", "Calm and technical", "dark",
    { bg: "#06212e", text: "#e9f6f8", accent: "#46d3cb", card: "#0f3242", gradient: "linear-gradient(145deg, #051b27 0%, #0a3346 100%)" }, { heading: "Outfit", body: "Inter", weight: 600 }, { decor: "waves" }),
  make("Sage Garden", "Natural and calm", "light",
    { bg: "#f3f6ee", text: "#233025", accent: "#467349", card: "#ffffff" }, { heading: "Lora", body: "DM Sans" }, { decor: "leaf" }),
  make("Swiss Press", "Sharp and graphic", "light",
    { bg: "#f7f7f4", text: "#121212", accent: "#dc2f1b", card: "#ffffff" }, { heading: "Space Grotesk", body: "Inter" }, { decor: "corner", corners: 0 }),
  make("Midnight Violet", "Vivid and energetic", "dark",
    { bg: "#150f26", text: "#f6f1ff", accent: "#c58bfd", card: "#231a3b", gradient: "linear-gradient(135deg, #130d22 0%, #2c1650 100%)" }, { heading: "Space Grotesk", body: "Inter" }, { decor: "glow" }),
  make("Sunset Studio", "Friendly and bright", "light",
    { bg: "#fff5ec", text: "#33203a", accent: "#d64f27", card: "#ffffff", gradient: "linear-gradient(150deg, #fffaf4 0%, #ffe8d8 100%)" }, { heading: "Outfit", body: "DM Sans" }, { decor: "sun" }),
  make("Rose Quartz", "Refined and gentle", "light",
    { bg: "#fdf5f5", text: "#3b1f2b", accent: "#c13a63", card: "#ffffff" }, { heading: "Playfair Display", body: "DM Sans" }),
  make("Graphite", "Focused and minimal", "dark",
    { bg: "#1a1c20", text: "#f3f4f6", accent: "#5ea0ff", card: "#26292f" }, { heading: "Manrope", body: "Inter" }, { decor: "lines" }),
];

const business: Theme[] = [
  make("Boardroom Navy", "Formal and assured", "dark", { bg: "#0d1b34", text: "#f2f5fb", accent: "#f0b429", card: "#182a4a" }, { heading: "Libre Franklin", body: "Inter" }, { collection: "Business", decor: "bar", corners: 0.4 }),
  make("Consultant", "Clear, structured, analytical", "light", { bg: "#ffffff", text: "#13294b", accent: "#00754a", card: "#f3f7f5" }, { heading: "Libre Franklin", body: "Inter" }, { collection: "Business", decor: "corner", corners: 0.3 }),
  make("Annual Report", "Polished and factual", "light", { bg: "#f8f9fb", text: "#1b2333", accent: "#c8102e", card: "#ffffff" }, { heading: "Archivo", body: "Inter" }, { collection: "Business", decor: "split", corners: 0.2 }),
  make("Capital Slate", "Finance and strategy", "dark", { bg: "#1c2530", text: "#eef2f6", accent: "#5cc8a1", card: "#283443" }, { heading: "Manrope", body: "Inter" }, { collection: "Business", decor: "lines", corners: 0.5 }),
  make("Blueprint Blue", "Plans and projects", "dark", { bg: "#123a6f", text: "#f0f6ff", accent: "#8ecbff", card: "#1b4a88" }, { heading: "Archivo", body: "Inter" }, { collection: "Business", decor: "grid", corners: 0.2 }),
  make("Pitch Deck", "Confident startup energy", "light", { bg: "#ffffff", text: "#17132b", accent: "#ff5a36", card: "#fff4f0" }, { heading: "Urbanist", body: "Figtree" }, { collection: "Business", decor: "blobs", corners: 1.3 }),
  make("Trust", "Healthcare and services", "light", { bg: "#f3fafa", text: "#0f3438", accent: "#0a8088", card: "#ffffff" }, { heading: "Figtree", body: "Figtree" }, { collection: "Business", decor: "waves", corners: 1.2 }),
];

const luxury: Theme[] = [
  make("Black Tie", "Gala and prestige", "dark", { bg: "#0c0c0d", text: "#f7f3ea", accent: "#d4af64", card: "#19191b" }, { heading: "Cormorant Garamond", body: "DM Sans", weight: 700 }, { collection: "Luxury", decor: "frame", corners: 0 }),
  make("Art Deco", "Twenties glamour", "dark", { bg: "#14201f", text: "#f6efdc", accent: "#d8b25c", card: "#1f302e" }, { heading: "Playfair Display", body: "DM Sans" }, { collection: "Luxury", decor: "deco", corners: 0 }),
  make("Champagne", "Weddings and events", "light", { bg: "#fbf7f0", text: "#3a2e22", accent: "#a5793f", card: "#fffdf8" }, { heading: "Cormorant Garamond", body: "DM Sans", weight: 700 }, { collection: "Luxury", decor: "frame", corners: 0.2 }),
  make("Burgundy Velvet", "Rich and dramatic", "dark", { bg: "#2b0d16", text: "#fbeeee", accent: "#e6b58a", card: "#40161f", gradient: "linear-gradient(140deg, #25090f 0%, #451622 100%)" }, { heading: "DM Serif Display", body: "DM Sans", weight: 400 }, { collection: "Luxury", decor: "deco", corners: 0.2 }),
  make("Midnight Pearl", "Jewellery and fashion", "dark", { bg: "#10131f", text: "#f3f1f7", accent: "#cdb9f2", card: "#1c2133" }, { heading: "Newsreader", body: "DM Sans", weight: 600 }, { collection: "Luxury", decor: "rings", corners: 0.4 }),
  make("Marble", "Calm, gallery-like", "light", { bg: "#f6f6f5", text: "#1d1d1f", accent: "#8a6d3b", card: "#ffffff" }, { heading: "Newsreader", body: "Inter", weight: 600 }, { collection: "Luxury", decor: "topo", corners: 0 }),
];

const tech: Theme[] = [
  make("Neon Grid", "Cyber and electric", "dark", { bg: "#080b14", text: "#eafcff", accent: "#22e0ff", card: "#111828" }, { heading: "Space Grotesk", body: "Inter" }, { collection: "Tech", decor: "grid", corners: 0.4 }),
  make("Circuit Board", "Engineering and hardware", "dark", { bg: "#08201c", text: "#e6fff6", accent: "#2ee6a6", card: "#0f302a" }, { heading: "JetBrains Mono", body: "Inter", scale: 0.82 }, { collection: "Tech", decor: "circuit", corners: 0.2 }),
  make("Deep Space", "Science and discovery", "dark", { bg: "#0a0a1a", text: "#f1f2ff", accent: "#8fa2ff", card: "#15162c", gradient: "linear-gradient(150deg, #07071a 0%, #1a1440 100%)" }, { heading: "Sora", body: "Inter", weight: 600, scale: 0.94 }, { collection: "Tech", decor: "stars", corners: 1 }),
  make("Terminal", "Code and developers", "dark", { bg: "#0d1117", text: "#e6edf3", accent: "#7ee787", card: "#161d27" }, { heading: "JetBrains Mono", body: "Inter", scale: 0.82 }, { collection: "Tech", decor: "dots", corners: 0.2 }),
  make("Hologram", "Artificial intelligence", "dark", { bg: "#120b24", text: "#f7f2ff", accent: "#ff7ad9", card: "#20143b", gradient: "linear-gradient(130deg, #0f0a20 0%, #23124a 100%)" }, { heading: "Outfit", body: "Inter", weight: 600 }, { collection: "Tech", decor: "glow", corners: 1.3 }),
  make("Cloud White", "Clean product launch", "light", { bg: "#fafbff", text: "#10142b", accent: "#5b5bf0", card: "#ffffff" }, { heading: "Plus Jakarta Sans", body: "Inter" }, { collection: "Tech", decor: "glow", corners: 1.4 }),
  make("Data Lab", "Research and dashboards", "light", { bg: "#f4f7f9", text: "#14212b", accent: "#0077b6", card: "#ffffff" }, { heading: "Space Grotesk", body: "Inter" }, { collection: "Tech", decor: "dots", corners: 0.6 }),
];

const creative: Theme[] = [
  make("Memphis Pop", "Playful eighties shapes", "light", { bg: "#fffaf0", text: "#1f1b2e", accent: "#ff4f79", card: "#ffffff" }, { heading: "Bricolage Grotesque", body: "DM Sans" }, { collection: "Creative", decor: "memphis", corners: 1.4 }),
  make("Bubblegum", "Sweet and joyful", "light", { bg: "#fff1f7", text: "#46122f", accent: "#e0368c", card: "#ffffff" }, { heading: "Lexend", body: "Figtree", scale: 0.93 }, { collection: "Creative", decor: "blobs", corners: 1.6 }),
  make("Retro Sunset", "Warm seventies", "light", { bg: "#fdf0dc", text: "#4a2212", accent: "#d9541e", card: "#fff9ee" }, { heading: "Bricolage Grotesque", body: "DM Sans" }, { collection: "Creative", decor: "sun", corners: 1.2 }),
  make("Electric Lime", "Loud and modern", "dark", { bg: "#14160f", text: "#f7faea", accent: "#c6f135", card: "#22251a" }, { heading: "Bricolage Grotesque", body: "Inter" }, { collection: "Creative", decor: "lines", corners: 0.8 }),
  make("Comic Strip", "Bold and lively", "light", { bg: "#fff7d6", text: "#1b1b1b", accent: "#d62839", card: "#ffffff" }, { heading: "Lexend", body: "Figtree", scale: 0.93 }, { collection: "Creative", decor: "dots", corners: 0.6 }),
  make("Watercolour", "Soft and artistic", "light", { bg: "#f7fbff", text: "#23314f", accent: "#4d7bd6", card: "#ffffff", gradient: "linear-gradient(140deg, #fdfcff 0%, #e6f0ff 100%)" }, { heading: "Fraunces", body: "DM Sans", weight: 600 }, { collection: "Creative", decor: "blobs", corners: 1.6 }),
  make("Carnival", "Festive and colourful", "dark", { bg: "#2a0f45", text: "#fff5fb", accent: "#ffb627", card: "#3c1a60" }, { heading: "Urbanist", body: "Figtree" }, { collection: "Creative", decor: "memphis", corners: 1.4 }),
  make("Peach Fuzz", "Gentle and friendly", "light", { bg: "#fff3ea", text: "#472a22", accent: "#cf5a3a", card: "#fffaf6" }, { heading: "Urbanist", body: "Figtree" }, { collection: "Creative", decor: "sun", corners: 1.5 }),
];

const nature: Theme[] = [
  make("Forest Canopy", "Deep woodland", "dark", { bg: "#10241a", text: "#eef7ee", accent: "#8fd18a", card: "#1b3527" }, { heading: "Bitter", body: "DM Sans" }, { collection: "Nature", decor: "leaf", corners: 0.8 }),
  make("Botanical", "Fresh and organic", "light", { bg: "#f7faf3", text: "#1f3324", accent: "#3f7d3a", card: "#ffffff" }, { heading: "Crimson Pro", body: "DM Sans", weight: 700 }, { collection: "Nature", decor: "leaf", corners: 1 }),
  make("Desert Dune", "Earthy and warm", "light", { bg: "#f8efe2", text: "#43301f", accent: "#b0622c", card: "#fffaf2" }, { heading: "Bitter", body: "DM Sans" }, { collection: "Nature", decor: "topo", corners: 0.8 }),
  make("Ocean Breeze", "Coastal and light", "light", { bg: "#eff8fb", text: "#0e3445", accent: "#0b7c99", card: "#ffffff", gradient: "linear-gradient(170deg, #fafdfe 0%, #dcf0f6 100%)" }, { heading: "Figtree", body: "Figtree" }, { collection: "Nature", decor: "waves", corners: 1.4 }),
  make("Northern Lights", "Arctic glow", "dark", { bg: "#071a24", text: "#ecfbf8", accent: "#5ff0bd", card: "#10303d", gradient: "linear-gradient(150deg, #061420 0%, #0d3b40 100%)" }, { heading: "Outfit", body: "Inter", weight: 600 }, { collection: "Nature", decor: "glow", corners: 1.2 }),
  make("Mountain Stone", "Rugged and honest", "dark", { bg: "#26282b", text: "#f4f2ee", accent: "#e39a5b", card: "#34373b" }, { heading: "Archivo", body: "Inter" }, { collection: "Nature", decor: "topo", corners: 0.4 }),
  make("Cherry Blossom", "Spring and serenity", "light", { bg: "#fff7f8", text: "#4a2130", accent: "#c9476b", card: "#ffffff" }, { heading: "Crimson Pro", body: "DM Sans", weight: 700 }, { collection: "Nature", decor: "leaf", corners: 1.3 }),
];

const minimal: Theme[] = [
  make("Paper", "Quiet and typographic", "light", { bg: "#fbfaf7", text: "#222222", accent: "#222222", card: "#f3f1ec" }, { heading: "Newsreader", body: "Inter", weight: 600 }, { collection: "Minimal", corners: 0 }),
  make("Mono Light", "Pure black and white", "light", { bg: "#ffffff", text: "#0a0a0a", accent: "#0a0a0a", card: "#f5f5f5" }, { heading: "Inter", body: "Inter" }, { collection: "Minimal", corners: 0 }),
  make("Mono Dark", "Pure white on black", "dark", { bg: "#000000", text: "#ffffff", accent: "#ffffff", card: "#141414" }, { heading: "Inter", body: "Inter" }, { collection: "Minimal", corners: 0 }),
  make("Nordic", "Cool and uncluttered", "light", { bg: "#f1f3f4", text: "#263238", accent: "#4f7f8c", card: "#ffffff" }, { heading: "Figtree", body: "Figtree" }, { collection: "Minimal", decor: "split", corners: 0.6 }),
  make("Fine Line", "Delicate and precise", "light", { bg: "#ffffff", text: "#1d2430", accent: "#3757c8", card: "#f7f8fc" }, { heading: "Manrope", body: "Inter" }, { collection: "Minimal", decor: "rings", corners: 0.5 }),
];

/** All designed themes. */
export const featuredThemes: Theme[] = [...signature, ...business, ...luxury, ...tech, ...creative, ...nature, ...minimal];

export const THEME_COLLECTIONS = ["Signature", "Business", "Luxury", "Tech", "Creative", "Nature", "Minimal", "Classic"] as const;
export const themesIn = (collection: string): Theme[] =>
  collection === "Classic" ? classicThemes : featuredThemes.filter((t) => t.collection === collection);

export { classicThemes };
/** Every theme, best first. */
export const allThemes: Theme[] = [...featuredThemes, ...classicThemes];

/** Decks store only the theme name. Unknown names keep the look they always had. */
export const themeByName = (name?: string | null): Theme => allThemes.find((t) => t.name === name) ?? classicThemes[0];
