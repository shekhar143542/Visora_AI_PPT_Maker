import { v4 as uuid } from "uuid";
import type { Theme } from "@/lib/types";
import { contrast, getPalette, resolveColor } from "@/lib/deck/palette";
import { applyTexts, slotsOf } from "@/lib/deck/slots";
import type { SlideSpec } from "@/lib/deck/spec";
import { plainText } from "@/lib/deck/text";
import { hasText, type DeckElement, type DeckSlide, type ImageElement } from "@/lib/deck/types";
import { drawSlide, type Picture } from "./design";
import { textsOf, titleOf } from "./measure";
import type { CheckId, Finding, FixRequest, Look, PictureNote, Source, SourceText } from "./types";

/** A presentation on the Critic's table: from a file, or one of the user's own. */
export interface Subject {
  title: string;
  slides: DeckSlide[];
  theme: Theme;
  /** Only for PowerPoint files: their own colours and fonts, which are not a Visora theme. */
  look?: Look;
  kind: "own" | "pptx" | "pdf";
  /** Only for PDFs. */
  sources?: Record<string, Source>;
}

/** The words and pictures of a slide, whatever it came from. */
export const sourceOf = (slide: DeckSlide, subject: Subject): Source => subject.sources?.[slide.id] ?? {
  texts: [...textsOf(slide)].sort((a, b) => (Math.abs(a.y - b.y) > 20 ? a.y - b.y : a.x - b.x)).map((e, i) => ({ id: `t${i + 1}`, text: plainText(e.paras).trim(), size: e.size, x: e.x, y: e.y, w: e.w, h: e.h })),
  images: slide.elements.filter((e): e is ImageElement => e.type === "image" && !e.locked && !!e.src && e.w > 70 && e.h > 50).map((e, i) => ({ id: `img${i + 1}`, src: e.src, x: e.x, y: e.y, w: e.w, h: e.h })),
};

/** A tiny scrap that lies inside another text, such as a letter forgotten under the title. */
export const isLeftover = (t: SourceText, all: SourceText[]) =>
  t.text.length < 16 && all.some((o) => o !== t && o.size > t.size * 2.2 && t.x > o.x - 4 && t.x + t.w < o.x + o.w + 4 && t.y > o.y - 4 && t.y + t.h < o.y + o.h + 4);

/** Tables and charts in words. */
export const dataOf = (slide: DeckSlide): string => slide.elements.flatMap((e) =>
  e.type === "table" ? [`Table:\n${e.cells.map((r) => r.join(" | ")).join("\n")}`]
    : e.type === "chart" ? [`Chart (${e.chart}${e.title ? `, ${e.title}` : ""}): ${e.series.map((s) => `${s.name}: ${e.labels.map((l, i) => `${l} ${e.prefix ?? ""}${s.values[i]}${e.suffix ?? ""}`).join(", ")}`).join("; ")}`] : []).join("\n");

export const lookTheme = (look: Look): Theme => ({
  name: `file ${look.bg} ${look.text} ${look.accent}`, type: contrast("#ffffff", look.bg) > contrast("#000000", look.bg) ? "dark" : "light",
  fontFamily: look.body, headingFont: look.heading, fontColor: look.text, backgroundColor: look.bg, slideBackgroundColor: look.bg, accentColor: look.accent,
});
/** Write a file's own colours and fonts into a slide our layouts have drawn. */
const inLook = (slide: DeckSlide, look: Look): DeckSlide => {
  const p = getPalette(lookTheme(look));
  const c = <T extends string | undefined>(v: T) => (v && v !== "none" ? resolveColor(v, p) : v);
  return {
    ...slide, background: { color: c(slide.background?.color ?? "bg") },
    elements: slide.elements.map((e): DeckElement => {
      if (e.type === "icon") return { ...e, color: c(e.color) };
      if (e.type === "chart") return e.colors ? e : { ...e, colors: p.chart };
      if (!hasText(e)) return e;
      return { ...e, color: c(e.color), font: e.font === "heading" ? look.heading : e.font ?? look.body, paras: e.paras.map((l) => l.map((r) => (r.c ? { ...r, c: c(r.c) } : r))), ...(e.type === "shape" && { fill: c(e.fill), stroke: c(e.stroke) }) } as DeckElement;
    }),
  };
};

/* ------------------------------------------------------------------ fixing */

export type Fixes = { specs?: SlideSpec[]; missing?: string[]; texts?: string[]; src?: string; refused?: string };
export type AskFix = (r: FixRequest) => Promise<Fixes>;
export interface Fixed { slides: DeckSlide[]; did: string[]; problem?: string }

/** Problems of the design. Others are solved by changing words. */
const DESIGN: CheckId[] = ["crowded", "colours", "idea", "images"];
export const needsRedesign = (f: Finding[]) => f.some((x) => x.fix === "auto" && DESIGN.includes(x.check));
/** Videos and several charts have no place in the layouts, so such a slide only gets better words. */
export const canRedesign = (slide: DeckSlide) => {
  const count = (t: DeckElement["type"]) => slide.elements.filter((e) => e.type === t && !e.locked).length;
  return !count("video") && count("chart") <= 1 && count("table") <= 1;
};

export const problemLines = (findings: Finding[]) => findings.filter((f) => f.fix === "auto").map((f) =>
  `${f.problem} ${f.advice}${f.corrections?.length ? ` Corrections: ${f.corrections.map((c) => `"${c.wrong}" -> "${c.right}"`).join("; ")}` : ""}`);

const withNote = (slide: DeckSlide, add: string): DeckSlide => ({ ...slide, notes: [slide.notes?.trim(), add].filter(Boolean).join("\n\n") });
const LEFT = "Not on the slide any more:";
const CHECK = "Check before presenting:";
/** The author's own notes, without what the Critic added below them. */
export const ownNotes = (notes = "") => notes.split(LEFT)[0].split(CHECK)[0].trim();

export interface Context { subject: Subject; ask: AskFix; shot?: string; pictures: PictureNote[]; n: number; outline: string[]; leftovers: Set<string>; keepLook: boolean }

export const redesignSlide = async (slide: DeckSlide, findings: Finding[], c: Context): Promise<Fixed> => {
  const { subject, ask } = c;
  const source = sourceOf(slide, subject);
  const wanted = c.pictures.filter((p) => p.keep).slice(0, 6);
  const shapes = new Map<string, Picture>();
  let swapped = 0;
  await Promise.all(wanted.map(async (p) => {
    const i = source.images.find((x) => x.id === p.id);
    if (!i) return;
    shapes.set(p.id, { src: i.src, ratio: i.w / i.h, diagram: p.diagram, caption: p.caption });
    if (!p.replaceWith) return;
    const res = await ask({ kind: "picture", deck: subject.title, about: "", problems: [], prompt: p.replaceWith, portrait: i.h > i.w });
    if (res.src) { shapes.set(p.id, { src: res.src, ratio: i.h > i.w ? 2 / 3 : 1.5, diagram: false, caption: p.replaceWith }); swapped++; }
  }));
  const chart = slide.elements.find((e) => e.type === "chart"), table = slide.elements.find((e) => e.type === "table");
  const texts = source.texts.filter((t) => !c.leftovers.has(t.id)).map((t) => t.text);
  const res = await ask({
    kind: "redesign", deck: subject.title, shot: c.shot, about: dataOf(slide), n: c.n, total: subject.slides.length, outline: c.outline, texts, problems: problemLines(findings), split: true,
    pictures: wanted.filter((p) => shapes.has(p.id)).map((p) => (p.replaceWith && swapped ? { ...p, caption: shapes.get(p.id)!.caption, diagram: false } : { ...p, wide: shapes.get(p.id)!.ratio > 1.55 })),
    ...(chart?.type === "chart" && { chart: { type: chart.chart, labels: chart.labels, series: chart.series, origin: chart.origin } }), ...(table?.type === "table" && { table: table.cells }),
  });
  if (!res.specs?.length) return { slides: [slide], did: [], problem: res.refused };
  const src = (id?: string) => (id ? shapes.get(id)?.src : undefined);
  let made = res.specs.map((s, i): DeckSlide => {
    const spec = { ...s, image: src(s.image), items: s.items?.map((it) => ({ ...it, image: src(it.image) })) };
    const built = drawSlide(spec, slide.slideOrder, [...shapes.values()]);
    // The user's own chart keeps its look.
    const elements = built.elements.map((e) => (e.type === "chart" && chart?.type === "chart" ? { ...chart, id: e.id, x: e.x, y: e.y, w: e.w, h: e.h, role: "chart" } : e));
    return { ...built, elements, id: i ? uuid() : slide.id, transition: slide.transition, footer: slide.footer, notes: i ? undefined : slide.notes };
  });
  if (c.keepLook && subject.look) { const { look } = subject; made = made.map((s) => inLook(s, look)); }
  const did = [made.length > 1 ? `Turned into ${made.length} clear slides` : "Rebuilt with a clean, readable layout"];
  const pictures = shapes.size - swapped;
  if (pictures) did.push(`Kept your ${pictures === 1 ? "picture" : `${pictures} pictures`}, large enough to read`);
  if (!swapped && wanted.length < source.images.length && findings.some((f) => f.check === "images" && f.fix === "auto" && /\b(match|relate|unrelated|nothing to do|irrelevant|fit)\b/i.test(f.problem))) did.push("Removed a picture that did not fit the slide");
  if (swapped) did.push(`Replaced ${swapped === 1 ? "a picture that did" : `${swapped} pictures that did`} not fit the slide`);
  const fixes = findings.flatMap((f) => f.corrections ?? []).length;
  if (fixes) did.push(`Corrected ${fixes} writing ${fixes === 1 ? "mistake" : "mistakes"}`);
  if (res.missing?.length) {
    made[0] = withNote(made[0], `${LEFT}\n${res.missing.map((m) => `- ${m}`).join("\n")}`);
    did.push(`Moved to the speaker notes: ${res.missing.map((l) => `“${l.length > 60 ? `${l.slice(0, 58)}…` : l}”`).join(", ")}`);
  }
  return { slides: remind(made, findings), did };
};

const remind = (slides: DeckSlide[], findings: Finding[]) => {
  const claims = findings.filter((f) => f.check === "facts");
  return claims.length ? [withNote(slides[0], `${CHECK}\n${claims.map((x) => `- ${x.problem}`).join("\n")}`), ...slides.slice(1)] : slides;
};

/** Correct the words and leave the design alone. */
export const rewordSlide = async (slide: DeckSlide, findings: Finding[], c: Pick<Context, "subject" | "ask" | "shot">): Promise<Fixed> => {
  const slots = slotsOf(slide.elements.filter((e) => !e.locked));
  const problems = problemLines(findings);
  if (!slots.length || !problems.length) return { slides: [slide], did: [] };
  const heading = titleOf(slide);
  const at = slots.findIndex((s) => s.id === heading?.id);
  const res = await c.ask({ kind: "texts", deck: c.subject.title, shot: c.shot, about: [slots.map((s) => s.text).join("\n"), dataOf(slide)].filter(Boolean).join("\n"), texts: slots.map((s) => s.text), problems, ...(at >= 0 && { title: at }) });
  if (!res.texts) return { slides: [slide], did: [], problem: res.refused };
  if (res.texts.every((t, i) => t === slots[i].text)) return { slides: [slide], did: [] };
  const next = applyTexts(slide, slots, res.texts);
  const did: string[] = [];
  if (at >= 0 && res.texts[at] !== slots[at].text) did.push(`New title: “${res.texts[at].replace(/\*\*/g, "")}”`);
  const fixes = findings.flatMap((f) => f.corrections ?? []).length;
  if (fixes) did.push(`Corrected ${fixes} writing ${fixes === 1 ? "mistake" : "mistakes"}`);
  if (!did.length) did.push("Improved the wording");
  return { slides: remind([{ ...next, ...(at >= 0 && { slideName: res.texts[at].replace(/\*\*/g, "").replace(/\s+/g, " ").slice(0, 200) }) }], findings), did };
};

/* ------------------------------------------------------------------ the look of the new slides */

const far = (a: string, b: string) => { const [x, y] = [a, b].map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
/** Visora themes that are closest to an uploaded file, best first. */
export const closestThemes = (look: Look, themes: Theme[]): Theme[] => {
  const hex = /^#[0-9a-f]{6}$/i;
  const cost = (t: Theme) => far(look.bg, t.slideBackgroundColor) * 1.4 + far(look.accent, t.accentColor) + far(look.text, t.fontColor) * 0.4;
  return themes.filter((t) => hex.test(t.slideBackgroundColor) && hex.test(t.accentColor) && hex.test(t.fontColor)).sort((a, b) => cost(a) - cost(b));
};
