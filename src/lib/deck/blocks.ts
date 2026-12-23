import { v4 as uuid } from "uuid";
import type { DeckElement, DeckSlide } from "./types";
import { hasText, SLIDE_H } from "./types";
import type { SlideSpec } from "./spec";
import { buildSlide, LAYOUT_SAMPLES, makeIcon, makeShape, makeText } from "./layouts";
import { isEmptyText } from "./text";

/** Ready-made content blocks that drop into any slide as one group. */

export interface Block { id: string; label: string; group: string; words: string; make: () => DeckElement[] }

const HEAD = { bold: true, font: "heading" } as const;
const pointer = (n: number) => ["First point", "Second point", "Third point", "Fourth point", "Fifth point"][n];

const fromLayout = (spec: SlideSpec) => () =>
  buildSlide({ ...spec, title: undefined, subtitle: undefined }).elements;

const callout = (icon: string, tint: string, title: string) => () => {
  const w = 900;
  return [
    makeShape([190, 280, w, 130], "round", { fill: tint, opacity: 0.14, radius: 18 }),
    makeShape([190, 280, 8, 130], "round", { fill: tint, radius: 4 }),
    makeIcon([226, 322, 44, 44], icon, tint),
    makeText([298, 304, w - 140, 34], title, { ...HEAD, size: 24, lineHeight: 1.2 }),
    makeText([298, 344, w - 140, 50], "Write the message you want people to notice.", { size: 20, color: "muted" }),
  ];
};

const funnel = (up: boolean) => () => {
  const n = 4;
  return Array.from({ length: n }, (_, i) => {
    const k = up ? i + 1 : n - i;
    const w = 220 + k * 130;
    return [
      makeShape([430 - w / 2, 200 + i * 106, w, 94], "round", { fill: "accent", opacity: 1 - (up ? i : n - 1 - i) * 0.1, radius: 14, ...HEAD, size: 24, paras: [[{ t: `Stage ${i + 1}` }]] }),
      makeText([840, 212 + i * 106, 360, 70], "Add a short explanation here.", { size: 20, color: "muted", valign: "middle" }),
    ];
  }).flat();
};

const cycle = () => {
  const n = 4;
  return Array.from({ length: n }, (_, i) => {
    const a = (Math.PI * 2 * i) / n - Math.PI / 2;
    const cx = 640 + Math.cos(a) * 250;
    const cy = 410 + Math.sin(a) * 175;
    const m = a + Math.PI / n;
    return [
      makeShape([cx - 105, cy - 48, 210, 96], "round", { fill: i ? "surface" : "accent", stroke: i ? "border" : undefined, strokeWidth: i ? 1.5 : 0, color: i ? "text" : "onAccent", radius: 48, ...HEAD, size: 22, paras: [[{ t: `Step ${i + 1}` }]] }),
      makeShape([640 + Math.cos(m) * 225 - 19, 410 + Math.sin(m) * 165 - 15, 38, 30], "arrow", { fill: "accent", opacity: 0.55, rotation: Math.round(((m + Math.PI / 2) * 180) / Math.PI) }),
    ];
  }).flat();
};

const progress = () => [82, 64, 45].flatMap((v, i) => {
  const y = 240 + i * 110;
  return [
    makeText([190, y, 700, 32], pointer(i), { ...HEAD, size: 22, lineHeight: 1.2 }),
    makeText([890, y, 200, 32], `${v}%`, { ...HEAD, size: 22, align: "right", color: "accent", lineHeight: 1.2 }),
    makeShape([190, y + 42, 900, 16], "round", { fill: "accentSoft", radius: 8 }),
    makeShape([190, y + 42, 9 * v, 16], "round", { fill: "accent", radius: 8 }),
  ];
});

const checklist = () => [0, 1, 2, 3].flatMap((i) => [
  makeShape([190, 230 + i * 80, 46, 46], "round", { fill: "accentSoft", radius: 14 }),
  makeIcon([200, 240 + i * 80, 26, 26], "check"),
  makeText([260, 230 + i * 80, 820, 46], pointer(i), { size: 24, valign: "middle" }),
]);

const button = () => [makeShape([500, 320, 280, 76], "round", { radius: 38, ...HEAD, size: 24, shadow: true, paras: [[{ t: "Learn more" }]] })];

const team = () => [0, 1, 2].flatMap((i) => [
  makeShape([190 + i * 320, 220, 260, 300], "round", { fill: "surface", stroke: "border", strokeWidth: 1, radius: 24 }),
  makeShape([265 + i * 320, 250, 110, 110], "ellipse", { fill: "accentSoft" }),
  makeIcon([297 + i * 320, 282, 46, 46], "users"),
  makeText([210 + i * 320, 384, 220, 34], "Full name", { ...HEAD, size: 24, align: "center", lineHeight: 1.2 }),
  makeText([210 + i * 320, 424, 220, 60], "Role or title", { size: 18, align: "center", color: "muted" }),
]);

const pricing = () => ["Basic", "Standard", "Premium"].flatMap((name, i) => {
  const x = 130 + i * 350;
  const on = i === 1;
  const c = on ? "onAccent" : "text";
  return [
    makeShape([x, 190, 320, 400], "round", { fill: on ? "accent" : "surface", stroke: on ? undefined : "border", strokeWidth: on ? 0 : 1, radius: 26 }),
    makeText([x + 30, 220, 260, 34], name, { ...HEAD, size: 24, color: c, lineHeight: 1.2 }),
    makeText([x + 30, 262, 260, 66], "$00", { ...HEAD, size: 52, color: on ? "onAccent" : "accent", lineHeight: 1.15 }),
    makeText([x + 30, 350, 260, 200], "First feature\nSecond feature\nThird feature", { size: 20, color: c, list: "bullet", lineHeight: 1.8 }),
  ];
});

const quoteBlock = () => [
  makeText([200, 210, 120, 110], "“", { ...HEAD, size: 130, color: "accent", lineHeight: 1 }),
  makeText([240, 290, 800, 130], "Add a memorable quote here.", { font: "heading", italic: true, size: 36, lineHeight: 1.35 }),
  makeText([240, 440, 800, 34], "— Name, role", { size: 20, color: "muted" }),
];

const swot = () => [["Strengths", "#16a34a"], ["Weaknesses", "#dc2626"], ["Opportunities", "#2563eb"], ["Threats", "#d97706"]].flatMap(([name, c], i) => {
  const x = 80 + (i % 2) * 572;
  const y = 180 + Math.floor(i / 2) * 246;
  return [
    makeShape([x, y, 548, 226], "round", { fill: c, opacity: 0.13, radius: 20 }),
    makeText([x + 28, y + 22, 490, 34], name, { ...HEAD, size: 24, color: c, lineHeight: 1.2 }),
    makeText([x + 28, y + 68, 490, 140], "First point\nSecond point", { size: 20, list: "bullet", lineHeight: 1.6 }),
  ];
});

const S = LAYOUT_SAMPLES;
const more = (s: SlideSpec, n: number): SlideSpec => ({ ...s, items: Array.from({ length: n }, (_, i) => ({ ...(s.items![i % s.items!.length]), title: `Heading ${i + 1}` })) });

export const BLOCKS: Block[] = [
  { id: "cards3", label: "3 cards", group: "Cards", words: "smart boxes features", make: fromLayout(more(S.cards, 3)) },
  { id: "cards4", label: "4 cards", group: "Cards", words: "smart boxes features", make: fromLayout(more(S.cards, 4)) },
  { id: "cards6", label: "6 cards", group: "Cards", words: "smart boxes grid", make: fromLayout(more(S.cards, 6)) },
  { id: "columns", label: "Columns", group: "Cards", words: "two text", make: fromLayout(S.columns) },
  { id: "gallery", label: "Image cards", group: "Cards", words: "gallery photos pictures", make: fromLayout(S.images) },
  { id: "team", label: "Team", group: "Cards", words: "people members profile", make: team },
  { id: "pricing", label: "Pricing", group: "Cards", words: "plans price", make: pricing },
  { id: "process", label: "Process", group: "Diagrams", words: "steps how it works", make: fromLayout(S.process) },
  { id: "timeline", label: "Timeline", group: "Diagrams", words: "dates history roadmap", make: fromLayout(S.timeline) },
  { id: "funnel", label: "Funnel", group: "Diagrams", words: "sales stages", make: funnel(false) },
  { id: "pyramid", label: "Pyramid", group: "Diagrams", words: "hierarchy levels", make: funnel(true) },
  { id: "cycle", label: "Cycle", group: "Diagrams", words: "loop circle", make: cycle },
  { id: "compare", label: "Comparison", group: "Diagrams", words: "versus before after pros cons", make: fromLayout(S.comparison) },
  { id: "swot", label: "SWOT", group: "Diagrams", words: "strengths weaknesses matrix quadrant", make: swot },
  { id: "stats", label: "Big numbers", group: "Data", words: "stats metrics kpi", make: fromLayout(S.stats) },
  { id: "progress", label: "Progress bars", group: "Data", words: "percent completion", make: progress },
  { id: "info", label: "Info box", group: "Callouts", words: "note callout", make: callout("lightbulb", "#3b82f6", "Good to know") },
  { id: "success", label: "Success box", group: "Callouts", words: "callout tip done", make: callout("check", "#16a34a", "Success") },
  { id: "warning", label: "Warning box", group: "Callouts", words: "callout caution alert", make: callout("flag", "#d97706", "Watch out") },
  { id: "quote", label: "Quote", group: "Callouts", words: "testimonial", make: quoteBlock },
  { id: "checklist", label: "Checklist", group: "Callouts", words: "todo tasks list", make: checklist },
  { id: "button", label: "Button", group: "Callouts", words: "link call to action cta", make: button },
];

/** Position a block in the free space of a slide and tie it together. */
export const placeBlock = (block: Block, slide: DeckSlide): DeckElement[] => {
  const els = block.make().filter((e) => e.type !== "text" || !isEmptyText(e.paras));
  const group = uuid();
  const top = Math.min(...els.map((e) => e.y));
  const height = Math.max(...els.map((e) => e.y + e.h)) - top;
  const used = slide.elements.filter((e) => e.h < SLIDE_H * 0.85 && (hasText(e) ? e.type === "shape" || !isEmptyText(e.paras) : true) && e.y >= 0);
  const below = Math.max(48, ...used.map((e) => e.y + e.h)) + 28;
  const y = below + height <= SLIDE_H - 24 ? Math.round(below + (SLIDE_H - 24 - below - height) * 0.3) : Math.max(20, Math.round((SLIDE_H - height) / 2));
  // Blocks are the user's own additions, so a layout change leaves them alone.
  return els.map((e) => ({ ...e, id: uuid(), y: e.y - top + y, group: els.length > 1 ? group : undefined, role: undefined }));
};

