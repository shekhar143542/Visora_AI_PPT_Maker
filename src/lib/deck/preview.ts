import type { DeckSlide } from "./types";
import type { SlideSpec } from "./spec";
import { buildSlide } from "./layouts";

const shorten = (s: string, max: number) => {
  const t = s.trim().replace(/\s+/g, " ");
  if (t.length <= max) return t;
  return t.slice(0, t.lastIndexOf(" ", max) > max / 2 ? t.lastIndexOf(" ", max) : max).replace(/[,.;:]$/, "") + "…";
};

/** The user's own title and outline, plus sample slides that show how the theme treats data and text. */
export const previewSpecs = (title: string, outlines: string[]): SlideSpec[] => {
  const topics = outlines.filter((o) => o.trim()).slice(0, 4);
  return [
    { layout: "title", title: shorten(title || "Your presentation", 80), subtitle: "A clear story, beautifully presented", image: "art:hills" },
    topics.length > 1
      ? { layout: "cards", title: "What we will cover", items: topics.map((o, i) => ({ title: `Part ${i + 1}`, text: shorten(o, 120) })) }
      : { layout: "cards", title: "What we will cover", items: [
          { title: "The background", text: "Where things stand today and why the topic matters now.", icon: "compass" },
          { title: "The approach", text: "The main ideas, explained simply and in a clear order.", icon: "lightbulb" },
          { title: "The outcome", text: "What changes as a result and what to do next.", icon: "target" },
        ] },
    { layout: "image-right", title: "Ideas that are easy to follow", bullets: ["One clear message on every slide", "Short points the audience can scan", "Visuals that support the story"], image: "art:orbit" },
    { layout: "chart", title: "Data that speaks for itself", body: "Sample chart. Colours and labels follow your theme automatically.", chart: { type: "column", labels: ["Q1", "Q2", "Q3", "Q4"], series: [{ name: "Sample", values: [32, 48, 61, 84] }], origin: "sample" } },
    { layout: "comparison", title: "Make the choice obvious", items: [
      { title: "Before", bullets: ["Scattered information", "Hard to remember", "Unclear next step"] },
      { title: "After", bullets: ["One simple story", "Memorable visuals", "A clear call to action"] },
    ] },
    { layout: "closing", title: "Thank you", subtitle: "Questions and discussion" },
  ];
};

export const buildPreview = (specs: SlideSpec[]): DeckSlide[] => specs.map(buildSlide);

/** Slides made from the outline alone, for writing the content by hand. */
export const outlineDeck = (title: string, outlines: string[]): DeckSlide[] => [
  buildSlide({ layout: "title", title: shorten(title, 120) }, 0),
  ...outlines.map((o, i) =>
    // A long outline item is a sentence, not a heading.
    buildSlide(o.length > 90 ? { layout: "text", title: "", body: o } : { layout: "text", title: o, body: "" }, i + 1)),
];
