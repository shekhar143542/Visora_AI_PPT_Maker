import { v4 as uuid } from "uuid";
import type {
  ChartElement, DeckColor, DeckElement, DeckSlide, IconElement, ImageElement, ShapeElement,
  ShapeKind, SlideBackground, TableElement, TextElement, TextStyle,
} from "./types";
import type { LayoutName, SlideSpec, SpecItem } from "./spec";
import { fitSize, markdownToParas, textHeight } from "./text";

/** Follows the theme's heading font. */
const HEADING = "heading";

/* ---------------------------------------------------------------- element factories */

type Box = [x: number, y: number, w: number, h: number];
const box = ([x, y, w, h]: Box) => ({
  id: uuid(), x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h),
});

export const makeText = (b: Box, text: string, style: Partial<TextStyle & TextElement> = {}): TextElement => ({
  ...box(b), type: "text", paras: markdownToParas(text), size: 22, color: "text", align: "left",
  valign: "top", lineHeight: 1.35, animation: "rise", ...style,
});
export const makeShape = (b: Box, shape: ShapeKind, style: Partial<ShapeElement> = {}): ShapeElement => ({
  ...box(b), type: "shape", shape, fill: "accent", paras: [[]], size: 22, color: "onAccent",
  align: "center", valign: "middle", lineHeight: 1.25, ...style,
});
export const makeImage = (b: Box, src = "", alt = "", style: Partial<ImageElement> = {}): ImageElement => ({
  ...box(b), type: "image", src, alt, fit: "cover", radius: 20, animation: "fade", ...style,
});
export const makeTable = (b: Box, cells: string[][]): TableElement => ({
  ...box(b), type: "table", role: "table", cells, header: true, size: 18, animation: "fade",
});
export const makeChart = (b: Box, chart: NonNullable<SlideSpec["chart"]>): ChartElement => ({
  ...box(b), type: "chart", role: "chart", origin: chart.origin, chart: chart.type, labels: chart.labels, series: chart.series, animation: "fade",
});
export const makeIcon = (b: Box, icon: string, color: DeckColor = "accent"): IconElement => ({
  ...box(b), type: "icon", icon, color,
});

/* ---------------------------------------------------------------- shared pieces */

const M = 80; // outer margin
const W = 1280 - M * 2;
const BOTTOM = 656;

/** Text that shrinks to fit its box. */
const fitted = (
  b: Box, text: string, max: number, min: number, style: Partial<TextStyle & TextElement> = {}
) => {
  const lh = style.lineHeight ?? 1.35;
  // Bullet and number markers take horizontal room.
  const indent = style.list && style.list !== "none" ? 1.5 : 0;
  let size = max;
  while (size > min && fitSize(text, b[2] - indent * size, b[3], size, size - 1, lh, style.bold) < size) size--;
  return makeText(b, text, { size, ...style });
};

const join = (...parts: (string | undefined)[]) => parts.filter(Boolean).join("\n");

interface Head { els: DeckElement[]; y: number }

/** Accent bar, title and optional intro. Returns where the content area starts. */
const header = (spec: SlideSpec, w = W, x = M, center = false): Head => {
  const els: DeckElement[] = [];
  let y = 64;
  const align = center ? "center" : "left";
  if (spec.title !== undefined) {
    els.push(makeShape([center ? x + w / 2 - 28 : x, y, 56, 6], "round", { fill: "accent", radius: 3 }));
    y += 22;
    const size = fitSize(spec.title, w, 112, 44, 26, 1.15, true);
    const h = Math.ceil(textHeight(spec.title || "X", size, w, 1.15, true)) + 6;
    els.push(makeText([x, y, w, h], spec.title, { role: "title",
      size, bold: true, font: HEADING, lineHeight: 1.15, align, placeholder: "Slide title",
    }));
    y += h + 10;
  }
  const intro = join(spec.subtitle, spec.body, spec.bullets?.map((b) => `• ${b}`).join("\n"));
  if (intro) {
    const size = fitSize(intro, w, 120, 21, 14, 1.4);
    const h = Math.min(170, Math.ceil(textHeight(intro, size, w, 1.4)) + 6);
    els.push(makeText([x, y, w, h], intro, { role: "body", size, color: "muted", lineHeight: 1.4, align }));
    y += h + 6;
  }
  return { els, y: y + 18 };
};

const titleOnly = (s: SlideSpec): SlideSpec => ({ layout: s.layout, title: s.title });

/** Body copy plus bullets, stacked inside a box and sharing one text size. */
const copy = (spec: SlideSpec, b: Box): DeckElement[] => {
  const [x, y, w, h] = b;
  const para = join(spec.subtitle, spec.body);
  const bullets = spec.bullets?.join("\n") ?? "";
  if (!para && !bullets)
    return spec.body === undefined ? [] : [makeText([x, y, w, Math.min(h, 120)], "", { role: "body", size: 24, lineHeight: 1.5, placeholder: "Start typing" })];
  const list = spec.numbered ? "number" : "bullet";
  const heights = (s: number) => ({
    p: para ? textHeight(para, s, w, 1.5) + 8 : 0,
    l: bullets ? textHeight(bullets, s, w - s * 1.5, 1.65) + 8 : 0,
  });
  let size = para.length + bullets.length < 260 ? 28 : 24;
  const gap = para && bullets ? 16 : 0;
  while (size > 12 && heights(size).p + heights(size).l + gap > h) size--;
  const { p, l } = heights(size);
  const els: DeckElement[] = [];
  if (para) els.push(makeText([x, y, w, bullets ? p : Math.min(h, p)], para, { role: "body", size, lineHeight: 1.5, color: bullets ? "muted" : "text" }));
  if (bullets) els.push(makeText([x, y + p + gap, w, Math.min(h - p - gap, l)], bullets, { role: "bullets", size, list, lineHeight: 1.65 }));
  return els;
};

const ICON_FALLBACK = ["sparkles", "target", "lightbulb", "rocket", "shield", "trending-up"];

interface Result { els: DeckElement[]; background?: SlideBackground }
type Builder = (spec: SlideSpec) => Result;

/** Grid geometry shared by the card-like layouts. */
const grid = (n: number, y: number, gap = 24, maxCols = 4) => {
  const cols = n <= maxCols ? n : Math.ceil(n / 2);
  const rows = Math.ceil(n / cols);
  const w = (W - gap * (cols - 1)) / cols;
  const h = (BOTTOM - y - gap * (rows - 1)) / rows;
  return Array.from({ length: n }, (_, i): Box => [
    M + (i % cols) * (w + gap), y + Math.floor(i / cols) * (h + gap), w, h,
  ]);
};

/** Pick one size for a row of texts so that neighbours match. */
const commonSize = (texts: { t: string; w: number; h: number }[], max: number, min: number, lh: number, bold = false) =>
  Math.min(max, ...texts.filter((x) => x.t).map((x) => fitSize(x.t, x.w, x.h, max, min, lh, bold)));

/** Tallest of a row of texts at the given size. */
const tallest = (texts: string[], size: number, w: number, lh: number, bold = false) =>
  Math.max(0, ...texts.map((t) => (t ? Math.ceil(textHeight(t, size, w, lh, bold)) + 6 : 0)));

/** Short content would hug the title, so move everything after it towards the middle of the free space. */
const balance = (els: DeckElement[], from: number): Result => {
  const body = els.slice(from);
  const slack = BOTTOM - Math.max(...body.map((e) => e.y + e.h));
  if (slack > 24) body.forEach((e) => { e.y += Math.round(Math.min(90, slack * 0.42)); });
  return { els };
};

/* ---------------------------------------------------------------- layouts */

const imageSide = (spec: SlideSpec, side: "left" | "right"): Result => {
  const iw = 500;
  const ix = side === "left" ? 0 : 1280 - iw;
  const tx = side === "left" ? iw + 64 : M;
  const tw = 1280 - iw - 64 - M;
  const els: DeckElement[] = [
    makeImage([ix, 0, iw, 720], spec.image, spec.imagePrompt ?? spec.title ?? "", { role: "image", radius: 0 }),
  ];
  const size = fitSize(spec.title ?? "", tw, 170, 44, 26, 1.15, true);
  const th = spec.title !== undefined ? Math.ceil(textHeight(spec.title || "X", size, tw, 1.15, true)) + 6 : 0;
  const content = copy(spec, [tx, 0, tw, 720 - 130 - th - 50]);
  const ch = content.length ? Math.max(...content.map((e) => e.y + e.h)) : 0;
  // Centre the whole text block vertically next to the picture.
  let y = Math.max(56, (720 - (th ? th + 46 : 0) - ch) / 2);
  if (spec.title !== undefined) {
    els.push(makeShape([tx, y, 56, 6], "round", { radius: 3 }));
    els.push(makeText([tx, y + 22, tw, th], spec.title, { role: "title", size, bold: true, font: HEADING, lineHeight: 1.15, placeholder: "Slide title" }));
    y += th + 46;
  }
  content.forEach((e) => els.push({ ...e, y: Math.round(e.y + y) }));
  return { els };
};

const hero = (spec: SlideSpec, withImage: boolean): Result => {
  const sub = join(spec.subtitle, spec.body, ...(spec.bullets ?? []));
  const els: DeckElement[] = [];
  const w = withImage ? 580 : 960;
  if (withImage) els.push(makeImage([740, 0, 540, 720], spec.image, spec.imagePrompt ?? spec.title ?? "", { role: "image", radius: 0 }));
  else {
    els.push(makeShape([980, -160, 460, 460], "ellipse", { fill: "accentSoft" }));
    els.push(makeShape([1130, 470, 320, 320], "ellipse", { fill: "none", stroke: "accent", strokeWidth: 2, opacity: 0.45 }));
  }
  const title = spec.title ?? "";
  const size = fitSize(title, w, 270, 76, 34, 1.08, true);
  const th = Math.ceil(textHeight(title || "X", size, w, 1.08, true)) + 8;
  const ss = fitSize(sub, w - 40, 230, 26, 14, 1.45);
  const sh = sub ? Math.min(250, Math.ceil(textHeight(sub, ss, w - 40, 1.45)) + 8) : 0;
  const y = (720 - th - sh - 60) / 2;
  els.push(makeShape([M, y, 88, 8], "round", { radius: 4 }));
  els.push(makeText([M, y + 34, w, th], title, { role: "title", size, bold: true, font: HEADING, lineHeight: 1.08, placeholder: "Presentation title" }));
  if (sub) els.push(makeText([M, y + 34 + th + 18, w - 40, sh], sub, { role: "body", size: ss, color: "muted", lineHeight: 1.45 }));
  return { els };
};

const accentPanel: Builder = (spec) => {
  const sub = join(spec.subtitle, spec.body, ...(spec.bullets ?? []));
  const title = spec.title ?? "";
  const size = fitSize(title, 960, 240, 64, 30, 1.12, true);
  const th = Math.ceil(textHeight(title || "X", size, 960, 1.12, true)) + 8;
  const ss = fitSize(sub, 860, 200, 26, 14, 1.45);
  const sh = sub ? Math.min(220, Math.ceil(textHeight(sub, ss, 860, 1.45)) + 8) : 0;
  const y = (720 - th - sh - (sub ? 24 : 0)) / 2;
  return {
    background: { color: "accent" },
    els: [
      makeShape([-140, 440, 420, 420], "ellipse", { fill: "onAccent", opacity: 0.08 }),
      makeShape([1010, -170, 460, 460], "ellipse", { fill: "onAccent", opacity: 0.1 }),
      makeText([160, y, 960, th], title, { role: "title", size, bold: true, font: HEADING, align: "center", color: "onAccent", lineHeight: 1.12, placeholder: "Section title" }),
      ...(sub ? [makeText([210, y + th + 24, 860, sh], sub, { role: "body", size: ss, align: "center", color: "onAccent", lineHeight: 1.45, opacity: 0.88 })] : []),
    ],
  };
};

const textSlide: Builder = (spec) => {
  const { els, y } = header(titleOnly(spec));
  const many = (spec.bullets?.length ?? 0) > 5 && !spec.body && !spec.subtitle && !spec.numbered;
  if (many) {
    const half = Math.ceil(spec.bullets!.length / 2);
    const cw = (W - 56) / 2;
    const cols = [spec.bullets!.slice(0, half), spec.bullets!.slice(half)].map((b) => b.join("\n"));
    const h = BOTTOM - y;
    const size = commonSize(cols.map((t) => ({ t, w: cw - 36, h })), 24, 13, 1.65);
    cols.forEach((t, i) => els.push(makeText([M + i * (cw + 56), y, cw, h], t, { role: "bullets", size, list: "bullet", lineHeight: 1.65 })));
  } else {
    // Long lines are hard to read, so keep text to a comfortable width.
    els.push(...copy(spec, [M, y, 1000, BOTTOM - y]));
  }
  return { els };
};

const cards: Builder = (spec) => {
  const items = spec.items ?? [];
  const { els, y } = header(spec);
  const from = els.length;
  let boxes = grid(items.length, y);
  const pad = boxes[0][3] > 210 ? 28 : 20;
  const withIcon = boxes[0][3] > 230;
  const top = withIcon ? 76 : 0;
  const tw = boxes[0][2] - pad * 2;
  const ts = commonSize(items.map((i) => ({ t: i.title ?? "", w: tw, h: 70 })), 27, 15, 1.2, true);
  const heads = items.map((i) => (i.title ? Math.ceil(textHeight(i.title, ts, tw, 1.2, true)) + 4 : 0));
  const headH = Math.max(...heads);
  let bh = boxes[0][3] - pad * 2 - top - (headH ? headH + 10 : 0);
  const bodies = items.map((i) => join(i.text, i.bullets?.map((b) => `• ${b}`).join("\n")));
  const bs = commonSize(bodies.map((t) => ({ t, w: tw, h: bh })), 22, 11, 1.45);
  // Cards are as tall as their text needs, but never look squashed.
  bh = Math.min(bh, Math.max(tallest(bodies, bs, tw, 1.45), items.length > 4 ? 60 : 130));
  const ch = pad * 2 + top + (headH ? headH + 10 : 0) + bh;
  const rowGap = 24;
  boxes = boxes.map(([x, by, w, h]) => [x, y + Math.round((by - y) / (h + rowGap)) * (ch + rowGap), w, ch]);
  items.forEach((item, i) => {
    const [x, by, w, h] = boxes[i];
    els.push(makeShape([x, by, w, h], "round", { fill: "surface", stroke: "border", strokeWidth: 1, radius: 20, animation: "rise" }));
    if (withIcon) {
      els.push(makeShape([x + pad, by + pad, 54, 54], "round", { fill: "accentSoft", radius: 16, animation: "rise" }));
      els.push({ ...makeIcon([x + pad + 13, by + pad + 13, 28, 28], item.icon ?? ICON_FALLBACK[i % 6]), animation: "rise", role: `item.${i}.icon` });
    }
    if (item.title) els.push(makeText([x + pad, by + pad + top, tw, headH], item.title, { role: `item.${i}.title`, size: ts, bold: true, font: HEADING, lineHeight: 1.2, placeholder: "Heading" }));
    if (bodies[i]) els.push(makeText([x + pad, by + pad + top + (headH ? headH + 10 : 0), tw, bh], bodies[i], { role: `item.${i}.text`, size: bs, color: "muted", lineHeight: 1.45 }));
  });
  return balance(els, from);
};

const columns: Builder = (spec) => {
  const items = spec.items ?? [];
  const { els, y } = header(spec);
  const from = els.length;
  const n = items.length;
  const gap = 48;
  const w = (W - gap * (n - 1)) / n;
  const ts = commonSize(items.map((i) => ({ t: i.title ?? "", w, h: 76 })), 28, 15, 1.2, true);
  const headH = Math.max(0, ...items.map((i) => (i.title ? Math.ceil(textHeight(i.title, ts, w, 1.2, true)) + 4 : 0)));
  const bodies = items.map((i) => ({ t: i.text ?? "", l: i.bullets?.join("\n") ?? "" }));
  let bh = BOTTOM - y - headH - 34;
  let bs = 26;
  const need = (b: { t: string; l: string }, s: number) =>
    (b.t ? textHeight(b.t, s, w, 1.5) + 14 : 0) + (b.l ? textHeight(b.l, s, w - s * 1.5, 1.6) : 0);
  while (bs > 12 && bodies.some((b) => need(b, bs) > bh)) bs--;
  bh = Math.min(bh, Math.max(...bodies.map((b) => need(b, bs))) + 16);
  items.forEach((item, i) => {
    const x = M + i * (w + gap);
    els.push(makeShape([x, y, w, 4], "round", { radius: 2, fill: i ? "border" : "accent" }));
    if (item.title) els.push(makeText([x, y + 22, w, headH], item.title, { role: `item.${i}.title`, size: ts, bold: true, font: HEADING, lineHeight: 1.2, placeholder: "Heading" }));
    const by = y + 22 + (headH ? headH + 12 : 0);
    const { t, l } = bodies[i];
    const pt = t ? Math.min(bh, textHeight(t, bs, w, 1.5) + 8) : 0;
    if (t) els.push(makeText([x, by, w, l ? pt : bh], t, { role: `item.${i}.text`, size: bs, color: "muted", lineHeight: 1.5 }));
    if (l) els.push(makeText([x, by + (pt ? pt + 6 : 0), w, bh - pt], l, { role: `item.${i}.text`, size: bs, list: spec.numbered ? "number" : "bullet", lineHeight: 1.6 }));
  });
  return balance(els, from);
};

const images: Builder = (spec) => {
  const items = spec.items ?? [];
  const { els, y } = header(spec);
  const boxes = grid(items.length, y, 28);
  const [, , w, h] = boxes[0];
  const hasCopy = items.some((i) => i.title || i.text || i.bullets);
  const ih = hasCopy ? h * 0.56 : h;
  const ts = commonSize(items.map((i) => ({ t: i.title ?? "", w, h: 54 })), 23, 14, 1.2, true);
  const headH = Math.max(0, ...items.map((i) => (i.title ? Math.ceil(textHeight(i.title, ts, w, 1.2, true)) + 4 : 0)));
  const bodies = items.map((i) => join(i.text, i.bullets?.map((b) => `• ${b}`).join("\n")));
  const bh = h - ih - 18 - headH - 4;
  const bs = commonSize(bodies.map((t) => ({ t, w, h: bh })), 18, 11, 1.4);
  items.forEach((item, i) => {
    const [x, by] = boxes[i];
    els.push(makeImage([x, by, w, ih], item.image, item.imagePrompt ?? item.title ?? "", { role: `item.${i}.image` }));
    if (item.title) els.push(makeText([x, by + ih + 16, w, headH], item.title, { role: `item.${i}.title`, size: ts, bold: true, font: HEADING, lineHeight: 1.2 }));
    if (bodies[i]) els.push(makeText([x, by + ih + 18 + headH, w, bh], bodies[i], { role: `item.${i}.text`, size: bs, color: "muted", lineHeight: 1.4 }));
  });
  return { els };
};

const stats: Builder = (spec) => {
  const items = spec.items ?? [];
  const { els, y } = header(spec);
  const from = els.length;
  let boxes = grid(items.length, y);
  const inner = boxes[0][2] - 56;
  const vs = commonSize(items.map((i) => ({ t: i.value ?? "", w: inner, h: 90 })), 68, 24, 1.1, true);
  const texts = items.map((i) => join(i.text, i.bullets?.join("\n")));
  const bh = boxes[0][3] - 56 - vs * 1.15 - 50;
  const bs = commonSize(texts.map((t) => ({ t, w: inner, h: bh })), 22, 11, 1.4);
  const need = Math.min(boxes[0][3], Math.max(230, 56 + vs * 1.2 + 6 + 44 + tallest(texts, bs, inner, 1.4) + 8));
  boxes = boxes.map(([x, by, w, h]) => [x, y + Math.round((by - y) / (h + 24)) * (need + 24), w, need]);
  items.forEach((item, i) => {
    const [x, by, w, h] = boxes[i];
    els.push(makeShape([x, by, w, h], "round", { fill: "surface", radius: 20, animation: "rise" }));
    els.push(makeShape([x, by + 28, 5, h - 56], "round", { fill: "accent", radius: 3 }));
    let ty = by + 28;
    els.push(makeText([x + 28, ty, inner, vs * 1.2], item.value ?? "", { role: `item.${i}.value`, size: vs, bold: true, font: HEADING, color: "accent", lineHeight: 1.1, animation: "zoom" }));
    ty += vs * 1.2 + 6;
    if (item.title) {
      els.push(fitted([x + 28, ty, inner, 36], item.title, 21, 13, { role: `item.${i}.title`, bold: true, font: HEADING, lineHeight: 1.2 }));
      ty += 44;
    }
    if (texts[i]) els.push(makeText([x + 28, ty, inner, by + h - 24 - ty], texts[i], { role: `item.${i}.text`, size: bs, color: "muted", lineHeight: 1.4 }));
  });
  return balance(els, from);
};

const steps = (spec: SlideSpec, dated: boolean): Result => {
  const items = spec.items ?? [];
  const { els, y } = header(spec);
  const from = els.length;
  const n = items.length;
  const gap = 24;
  const w = (W - gap * (n - 1)) / n;
  const cy = y + (dated ? 66 : 40);
  els.push(makeShape([M, cy - 1, W, 3], "line", { fill: "border", strokeWidth: 3 }));
  const label = (i: SpecItem, k: number) => (dated ? i.value ?? "" : i.value ?? String(k + 1));
  const ts = commonSize(items.map((i) => ({ t: i.title ?? "", w, h: 80 })), 27, 13, 1.2, true);
  const headH = Math.max(0, ...items.map((i) => (i.title ? Math.ceil(textHeight(i.title, ts, w, 1.2, true)) + 4 : 0)));
  const bodies = items.map((i) => join(i.text, i.bullets?.map((b) => `• ${b}`).join("\n")));
  const top = cy + 46;
  let bh = BOTTOM - top - headH - 10;
  const bs = commonSize(bodies.map((t) => ({ t, w, h: bh })), 23, 11, 1.45);
  bh = Math.min(bh, tallest(bodies, bs, w, 1.45));
  items.forEach((item, i) => {
    const x = M + i * (w + gap);
    const l = label(item, i);
    if (dated) {
      if (l) els.push(fitted([x, y, w, 42], l, 28, 14, { role: `item.${i}.value`, bold: true, font: HEADING, color: "accent", valign: "bottom", lineHeight: 1.1 }));
      els.push(makeShape([x, cy - 10, 20, 20], "ellipse", { fill: "accent", stroke: "bg", strokeWidth: 4, animation: "zoom" }));
    } else {
      els.push(makeShape([x, cy - 28, 56, 56], "ellipse", {
        paras: [[{ t: l }]], bold: true, font: HEADING, size: l.length > 2 ? 14 : 24, stroke: "bg", strokeWidth: 6, animation: "zoom",
      }));
    }
    if (item.title) els.push(makeText([x, top, w, headH], item.title, { role: `item.${i}.title`, size: ts, bold: true, font: HEADING, lineHeight: 1.2 }));
    if (bodies[i]) els.push(makeText([x, top + headH + 10, w, bh], bodies[i], { role: `item.${i}.text`, size: bs, color: "muted", lineHeight: 1.45 }));
  });
  return balance(els, from);
};

const comparison: Builder = (spec) => {
  const items = spec.items ?? [];
  if (items.length !== 2) return cards(spec);
  const { els, y } = header(spec);
  const from = els.length;
  const w = (W - 32) / 2;
  let h = BOTTOM - y;
  const bodies = items.map((i) => join(i.text, ...(i.bullets ?? [])));
  const bs = commonSize(bodies.map((t) => ({ t, w: w - 112, h: h - 130 })), 26, 12, 1.6);
  h = Math.min(h, Math.max(300, tallest(bodies, bs, w - 112, 1.6) + 130));
  items.forEach((item, i) => {
    const x = M + i * (w + 32);
    const strong = i === 1;
    const color: DeckColor = strong ? "onAccent" : "text";
    els.push(makeShape([x, y, w, h], "round", {
      fill: strong ? "accent" : "surface", stroke: strong ? undefined : "border", strokeWidth: strong ? 0 : 1, radius: 24, animation: "rise",
    }));
    els.push(fitted([x + 36, y + 32, w - 72, 44], item.title ?? "", 28, 15, { role: `item.${i}.title`, bold: true, font: HEADING, color, lineHeight: 1.2, placeholder: "Option" }));
    els.push(makeText([x + 36, y + 92, w - 72, h - 120], bodies[i], { role: `item.${i}.text`,
      size: bs, color, lineHeight: 1.6, list: item.bullets && !item.text ? "bullet" : "none",
    }));
  });
  return balance(els, from);
};

const quote: Builder = (spec) => {
  const q = spec.quote ?? "";
  const extra = join(spec.title, spec.body, ...(spec.bullets ?? []));
  const h = extra ? 260 : 320;
  const els: DeckElement[] = [
    makeShape([0, 0, 16, 720], "rect", { fill: "accent" }),
    makeText([110, 60, 200, 150], "“", { size: 190, bold: true, font: HEADING, color: "accent", lineHeight: 1, animation: "fade" }),
    fitted([150, 200, 980, h], q, 46, 20, { role: "quote", italic: true, font: HEADING, valign: "middle", lineHeight: 1.35, placeholder: "Quote" }),
  ];
  let y = 200 + h + 20;
  if (spec.author) {
    els.push(makeText([150, y, 980, 34], `— ${spec.author}`, { role: "author", size: 22, bold: true, font: HEADING, color: "muted" }));
    y += 46;
  }
  if (extra) els.push(fitted([150, y, 980, 690 - y], extra, 18, 12, { role: "body", color: "muted" }));
  return { els };
};

const table: Builder = (spec) => {
  const { els, y } = header(spec);
  const cells = spec.table!;
  const h = Math.min(BOTTOM - y, cells.length * 84);
  const cw = W / cells[0].length - 28;
  const size = commonSize(cells.flat().map((t) => ({ t, w: cw, h: h / cells.length - 14 })), 22, 11, 1.25);
  els.push({ ...makeTable([M, y, W, h], cells), size });
  return balance(els, els.length - 1);
};

const chart: Builder = (spec) => {
  const side = join(spec.subtitle, spec.body) || spec.bullets?.length;
  const { els, y } = header(titleOnly(spec));
  const h = BOTTOM - y;
  const cw = side ? 720 : W;
  els.push(makeChart([M, y, cw, h], spec.chart!));
  if (side) {
    const x = M + cw + 40;
    els.push(makeShape([x, y, W - cw - 40, h], "round", { fill: "surface", radius: 20 }));
    els.push(...copy(spec, [x + 28, y + 28, W - cw - 96, h - 56]));
  }
  return { els };
};

const builders: Record<LayoutName, Builder> = {
  title: (s) => hero(s, !!(s.image || s.imagePrompt)),
  section: accentPanel,
  closing: accentPanel,
  text: textSlide,
  bullets: textSlide,
  "image-left": (s) => imageSide(s, "left"),
  "image-right": (s) => imageSide(s, "right"),
  "image-full": (s) => {
    const sub = join(s.subtitle, s.body, ...(s.bullets ?? []));
    return {
      background: { color: "#0b0f19" },
      els: [
        makeImage([0, 0, 1280, 720], s.image, s.imagePrompt ?? s.title ?? "", { role: "image", radius: 0 }),
        makeShape([0, 0, 1280, 720], "rect", { fill: "#000000", opacity: 0.5 }),
        fitted([M, 330, 1000, 170], s.title ?? "", 60, 28, { role: "title", bold: true, font: HEADING, color: "#ffffff", valign: "bottom", lineHeight: 1.1 }),
        ...(sub ? [fitted([M, 516, 900, 140], sub, 24, 13, { role: "body", color: "#e5e7eb" })] : []),
      ],
    };
  },
  columns, cards, images, stats, comparison, quote, table, chart,
  process: (s) => steps(s, false),
  timeline: (s) => steps(s, true),
};

export const LAYOUT_LABELS: Record<LayoutName, string> = {
  title: "Title", section: "Section", text: "Text", bullets: "Bullets", "image-left": "Image left",
  "image-right": "Image right", "image-full": "Full image", columns: "Columns", cards: "Cards",
  images: "Image cards", stats: "Big numbers", process: "Process", timeline: "Timeline",
  comparison: "Comparison", quote: "Quote", table: "Table", chart: "Chart", closing: "Closing",
};

/** Turn content into a designed slide. */
export const buildSlide = (spec: SlideSpec, order = 0): DeckSlide => {
  const { els, background } = builders[spec.layout](spec);
  // Everything the layout drew for looks, so a layout change can replace it.
  els.forEach((e) => { e.role ??= "decor"; });
  return {
    id: uuid(),
    slideName: spec.title ?? LAYOUT_LABELS[spec.layout],
    type: spec.layout,
    slideOrder: order,
    // Kept so that code reading the old format still finds a valid, empty tree.
    content: { id: uuid(), type: "column", name: "Column", content: [] },
    elements: els,
    background,
    notes: spec.notes,
    transition: "fade",
  };
};

const lorem = "Add a short supporting sentence here.";
const item = (title: string, extra: Partial<SpecItem> = {}): SpecItem => ({ title, text: lorem, ...extra });

/** Starter content for the "New slide" gallery. */
export const LAYOUT_SAMPLES: Record<LayoutName, SlideSpec> = {
  title: { layout: "title", title: "Presentation title", subtitle: "Subtitle or presenter name" },
  section: { layout: "section", title: "Section title", subtitle: "What this part covers" },
  text: { layout: "text", title: "Slide title", body: "Write your main message here. Keep it short so the audience can read it at a glance." },
  bullets: { layout: "bullets", title: "Key points", bullets: ["First key point", "Second key point", "Third key point", "Fourth key point"] },
  "image-left": { layout: "image-left", title: "Slide title", body: "Describe the picture and why it matters." },
  "image-right": { layout: "image-right", title: "Slide title", bullets: ["First point", "Second point", "Third point"] },
  "image-full": { layout: "image-full", title: "A bold statement", subtitle: "With a full-size picture behind it" },
  columns: { layout: "columns", title: "Two ideas", items: [item("First idea"), item("Second idea")] },
  cards: { layout: "cards", title: "Three highlights", items: [item("Highlight one"), item("Highlight two"), item("Highlight three")] },
  images: { layout: "images", title: "Gallery", items: [item("First"), item("Second"), item("Third")] },
  stats: { layout: "stats", title: "Results at a glance", items: [item("Metric one", { value: "00%" }), item("Metric two", { value: "00" }), item("Metric three", { value: "0x" })] },
  process: { layout: "process", title: "How it works", items: [item("Plan"), item("Build"), item("Test"), item("Launch")] },
  timeline: { layout: "timeline", title: "Timeline", items: [item("Start", { value: "Q1" }), item("Grow", { value: "Q2" }), item("Scale", { value: "Q3" }), item("Finish", { value: "Q4" })] },
  comparison: { layout: "comparison", title: "Compare", items: [{ title: "Before", bullets: ["First point", "Second point"] }, { title: "After", bullets: ["First point", "Second point"] }] },
  quote: { layout: "quote", quote: "Add a memorable quote here.", author: "Name" },
  table: { layout: "table", title: "Table", table: [["Item", "Detail", "Status"], ["First", "Detail", "Done"], ["Second", "Detail", "Next"], ["Third", "Detail", "Later"]] },
  chart: { layout: "chart", title: "Chart", chart: { type: "column", labels: ["A", "B", "C", "D"], series: [{ name: "Sample data", values: [40, 65, 50, 80] }], origin: "sample" } },
  closing: { layout: "closing", title: "Thank you", subtitle: "Questions?" },
};
export const blankSlide = (): DeckSlide => ({
  ...buildSlide({ layout: "text" }), type: "blank", slideName: "Blank", elements: [],
});
