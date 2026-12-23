import type { Theme } from "@/lib/types";
import type { DeckSlide } from "./types";
import type { SlideSpec } from "./spec";
import { buildSlide } from "./layouts";
import { getPalette, mix } from "./palette";

/** Abstract artwork in the theme's own colours, so previews need no stock photos. */
const artwork = (theme: Theme, seed: number): string => {
  const p = getPalette(theme);
  const a = p.accent;
  const deep = mix(a, "#000000", 0.45);
  const soft = mix(a, p.bg, 0.55);
  const pale = mix(a, "#ffffff", 0.6);
  const scenes = [
    `<circle cx="560" cy="250" r="150" fill="${pale}"/><path d="M0 640Q200 470 420 590T800 500V1000H0Z" fill="${soft}" opacity=".85"/><path d="M0 760Q240 600 470 720T800 650V1000H0Z" fill="${a}"/><path d="M0 880Q260 740 520 850T800 800V1000H0Z" fill="${deep}"/>`,
    `<g fill="none" stroke="${pale}" stroke-width="2" opacity=".55">${Array.from({ length: 9 }, (_, i) => `<circle cx="640" cy="260" r="${90 + i * 75}"/>`).join("")}</g><circle cx="640" cy="260" r="120" fill="${pale}"/><circle cx="210" cy="760" r="210" fill="${deep}" opacity=".75"/><circle cx="330" cy="640" r="90" fill="${a}"/>`,
  ];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000" viewBox="0 0 800 1000" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${soft}"/><stop offset="1" stop-color="${mix(a, deep, 0.35)}"/></linearGradient></defs><rect width="800" height="1000" fill="url(#g)"/>${scenes[seed % scenes.length]}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
};

const shorten = (s: string, max: number) => {
  const t = s.trim().replace(/\s+/g, " ");
  if (t.length <= max) return t;
  return t.slice(0, t.lastIndexOf(" ", max) > max / 2 ? t.lastIndexOf(" ", max) : max).replace(/[,.;:]$/, "") + "…";
};

/** The user's own title and outline, plus sample slides that show how the theme treats data and text. */
export const previewSpecs = (title: string, outlines: string[]): SlideSpec[] => {
  const topics = outlines.filter((o) => o.trim()).slice(0, 4);
  return [
    { layout: "title", title: shorten(title || "Your presentation", 80), subtitle: "A clear story, beautifully presented", image: "art:0" },
    topics.length > 1
      ? { layout: "cards", title: "What we will cover", items: topics.map((o, i) => ({ title: `Part ${i + 1}`, text: shorten(o, 120) })) }
      : { layout: "cards", title: "What we will cover", items: [
          { title: "The background", text: "Where things stand today and why the topic matters now.", icon: "compass" },
          { title: "The approach", text: "The main ideas, explained simply and in a clear order.", icon: "lightbulb" },
          { title: "The outcome", text: "What changes as a result and what to do next.", icon: "target" },
        ] },
    { layout: "image-right", title: "Ideas that are easy to follow", bullets: ["One clear message on every slide", "Short points the audience can scan", "Visuals that support the story"], image: "art:1" },
    { layout: "chart", title: "Data that speaks for itself", body: "Sample chart. Colours and labels follow your theme automatically.", chart: { type: "column", labels: ["Q1", "Q2", "Q3", "Q4"], series: [{ name: "Sample", values: [32, 48, 61, 84] }], origin: "sample" } },
    { layout: "comparison", title: "Make the choice obvious", items: [
      { title: "Before", bullets: ["Scattered information", "Hard to remember", "Unclear next step"] },
      { title: "After", bullets: ["One simple story", "Memorable visuals", "A clear call to action"] },
    ] },
    { layout: "closing", title: "Thank you", subtitle: "Questions and discussion" },
  ];
};

export const buildPreview = (specs: SlideSpec[]): DeckSlide[] => specs.map(buildSlide);

/** Swap in artwork for the current theme. Everything else already follows the theme by itself. */
export const paintPreview = (slides: DeckSlide[], theme: Theme): DeckSlide[] =>
  slides.map((s) => ({
    ...s,
    elements: s.elements.map((e) => (e.type === "image" && e.src.startsWith("art:") ? { ...e, src: artwork(theme, +e.src.slice(4)) } : e)),
  }));

/** Slides made from the outline alone, for writing the content by hand. */
export const outlineDeck = (title: string, outlines: string[]): DeckSlide[] => [
  buildSlide({ layout: "title", title: shorten(title, 120) }, 0),
  ...outlines.map((o, i) =>
    // A long outline item is a sentence, not a heading.
    buildSlide(o.length > 90 ? { layout: "text", title: "", body: o } : { layout: "text", title: o, body: "" }, i + 1)),
];
