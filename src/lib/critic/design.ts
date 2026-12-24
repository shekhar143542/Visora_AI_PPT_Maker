import { buildSlide, makeIcon, makeImage, makeShape, makeText } from "@/lib/deck/layouts";
import type { SlideSpec, SpecItem } from "@/lib/deck/spec";
import { textHeight } from "@/lib/deck/text";
import type { DeckElement, DeckSlide, TextElement } from "@/lib/deck/types";

/**
 * How the Critic draws the slides it has rebuilt. Everything is large enough for the last row:
 * text fills the slide, and diagrams stay whole on a white card.
 */

export interface Picture { src: string; ratio: number; diagram: boolean; caption: string }

const M = 72, W = 1280 - M * 2, BOTTOM = 664;
/** Headings may be set in a wide font, so they are measured with some reserve. */
const WIDE = 0.86;
const SMALLEST = 19;

const height = (t: string, size: number, w: number, lh: number, bold = false) => (t ? Math.ceil(textHeight(t, size, w * (bold ? WIDE : 0.94), lh, bold)) + 4 : 0);
/** The largest size at which all these texts fit their boxes, so that neighbours match. */
const share = (list: { t: string; w: number; h: number }[], max: number, lh: number, bold = false, min = SMALLEST) => {
  for (let s = max; s > min; s--) if (list.every((x) => height(x.t, s, x.w, lh, bold) <= x.h)) return s;
  return min;
};
const words = (i: SpecItem) => [i.text, ...(i.bullets ?? []).map((b) => `• ${b}`)].filter(Boolean).join("\n");

const heading = (title: string, w = W): { els: DeckElement[]; y: number } => {
  const size = share([{ t: title, w, h: 104 }], 46, 1.12, true, 30);
  const h = height(title, size, w, 1.12, true);
  return {
    els: [makeShape([M, 52, 60, 6], "round", { radius: 3 }), makeText([M, 70, w, h], title, { role: "title", size, bold: true, font: "heading", lineHeight: 1.12 })],
    y: 70 + h + 26,
  };
};

const onCard = (p: Picture, x: number, y: number, w: number, h: number, role: string): DeckElement[] => {
  const pad = 18, tall = Math.min((w - pad * 2) / p.ratio, h - pad * 2);
  const [iw, ih] = [Math.round(tall * p.ratio), Math.round(tall)];
  const [cx, cy] = [Math.round(x + (w - iw) / 2), Math.round(y + (h - ih) / 2)];
  return [
    makeShape([cx - pad, cy - pad, iw + pad * 2, ih + pad * 2], "round", { fill: "#ffffff", stroke: "border", strokeWidth: 1, radius: 18, shadow: true, animation: "fade" }),
    makeImage([cx, cy, iw, ih], p.src, p.caption, { role, radius: 4, fit: "contain" }),
  ];
};
const picture = (p: Picture, x: number, y: number, w: number, h: number, role: string): DeckElement[] =>
  p.diagram || Math.abs(p.ratio - w / h) > 0.55 ? onCard(p, x, y, w, h, role) : [makeImage([x, y, w, h], p.src, p.caption, { role, radius: 18 })];

/** "Term: explanation" and "Term – explanation" become a heading with its text. */
const parts = (line: string): SpecItem => {
  const m = line.match(/^\**([^:–—=]{3,34}?)\**\s*(?::|\s[–—])\s+([^:;]{3,})$/);
  if (!m || m[1].trim().split(/\s+/).length > 4) return { text: line };
  const text = m[2].trim();
  return { title: m[1].trim(), text: text[0].toUpperCase() + text.slice(1) };
};

/** One row for every point, over the full height. */
const rows = (items: SpecItem[], x: number, y: number, w: number, numbered: boolean): DeckElement[] => {
  const n = items.length, gap = n > 5 ? 10 : 14;
  const room = (BOTTOM - y - gap * (n - 1)) / n;
  const tx = numbered ? 84 : 36, tw = w - tx - 26;
  const both = items.some((i) => i.title && words(i));
  let ts = n <= 4 ? 30 : 27, h: number[] = [];
  /** Beside points with a heading, a point without one is set like a heading, only not bold. */
  const size = (i: SpecItem, s: number) => (i.title ? s - 3 : both ? s - 1 : s);
  const need = (i: SpecItem, s: number) => (i.title ? height(i.title, both ? s : s + 1, tw, 1.2, true) : 0) + (words(i) ? height(words(i), size(i, s), tw, 1.3) : 0) + 26;
  for (; ts > SMALLEST + 1; ts--) { h = items.map((i) => need(i, ts)); if (h.reduce((a, b) => a + b, 0) + gap * (n - 1) <= BOTTOM - y) break; }
  h = items.map((i) => need(i, ts));
  // Rows are equally high when that works, and never taller than looks good.
  const even = Math.min(Math.max(room, 0), 118);
  h = h.every((v) => v <= even) ? h.map(() => even) : h.map((v) => Math.max(v, Math.min(even, 64)));
  const total = h.reduce((a, b) => a + b, 0) + gap * (n - 1);
  const k = Math.min(1, (BOTTOM - y) / total);
  let at = y + Math.max(0, (BOTTOM - y - total) * 0.35);
  return items.flatMap((i, r): DeckElement[] => {
    const rh = h[r] * k, top = at;
    at += rh + gap;
    const body = words(i), th = i.title ? height(i.title, both ? ts : ts + 1, tw, 1.2, true) : 0, bh = body ? height(body, size(i, ts), tw, 1.3) : 0;
    const ty = top + (rh - th - bh) / 2;
    return [
      makeShape([x, top, w, rh], "round", { fill: "surface", stroke: "border", strokeWidth: 1, radius: 16, animation: "rise" }),
      numbered ? makeShape([x + 20, top + rh / 2 - 22, 44, 44], "ellipse", { fill: "accent", paras: [[{ t: String(r + 1) }]], size: 21, bold: true, animation: "rise" })
        : makeShape([x, top + 14, 6, rh - 28], "round", { fill: "accent", radius: 3, animation: "rise" }),
      ...(i.title ? [makeText([x + tx, ty, tw, th], i.title, { role: `item.${r}.title`, size: both ? ts : ts + 1, bold: true, font: "heading", lineHeight: 1.2 })] : []),
      ...(body ? [makeText([x + tx, ty + th, tw, bh], body, { role: `item.${r}.text`, size: size(i, ts), lineHeight: 1.3, color: i.title ? "muted" : "text" })] : []),
    ];
  });
};

const ICONS = ["sparkles", "target", "lightbulb", "rocket", "shield", "trending-up"];
const cards = (items: SpecItem[], y: number): DeckElement[] => {
  const n = items.length, gap = 22;
  const cols = n <= 3 ? n : n === 4 ? 2 : 3, lines = Math.ceil(n / cols);
  const w = (W - gap * (cols - 1)) / cols, max = (BOTTOM - y - gap * (lines - 1)) / lines;
  const pad = 26, side = cols === 2 || lines > 1;
  // With several rows the icon stands beside the heading, which leaves the height to the words.
  const tx = side ? 66 : 0, top = side ? 0 : 74, hw = w - pad * 2 - tx, bw = w - pad * 2;
  const hs = share(items.map((i) => ({ t: i.title ?? "", w: hw, h: 66 })), 27, 1.18, true, 20);
  const hh = Math.max(side ? 48 : 0, ...items.map((i) => height(i.title ?? "", hs, hw, 1.18, true)));
  const bs = share(items.map((i) => ({ t: words(i), w: bw, h: max - pad * 2 - top - hh - 12 })), 25, 1.35);
  const bh = Math.max(0, ...items.map((i) => height(words(i), bs, bw, 1.35)));
  const h = Math.min(max, Math.max(pad * 2 + top + hh + 12 + bh, lines > 1 ? Math.min(max, 200) : 300));
  const start = y + Math.max(0, (BOTTOM - y - h * lines - gap * (lines - 1)) * 0.35);
  return items.flatMap((i, k): DeckElement[] => {
    const inLast = k >= (lines - 1) * cols, short = inLast && n % cols ? ((cols - (n % cols)) * (w + gap)) / 2 : 0;
    const x = M + (k % cols) * (w + gap) + short, cy = start + Math.floor(k / cols) * (h + gap);
    const th = height(i.title ?? "", hs, hw, 1.18, true);
    return [
      makeShape([x, cy, w, h], "round", { fill: "surface", stroke: "border", strokeWidth: 1, radius: 20, animation: "rise" }),
      makeShape([x + pad, cy + pad, 48, 48], "round", { fill: "accentSoft", radius: 14, animation: "rise" }),
      { ...makeIcon([x + pad + 11, cy + pad + 11, 26, 26], i.icon ?? ICONS[k % 6]), role: `item.${k}.icon` },
      ...(i.title ? [makeText([x + pad + tx, cy + pad + top + (side ? (hh - th) / 2 : 0), hw, th], i.title, { role: `item.${k}.title`, size: hs, bold: true, font: "heading", lineHeight: 1.18 })] : []),
      ...(words(i) ? [makeText([x + pad, cy + pad + top + hh + 12, bw, h - pad * 2 - top - hh - 12], words(i), { role: `item.${k}.text`, size: bs, color: "muted", lineHeight: 1.35 })] : []),
    ];
  });
};

/** A picture with its text. Diagrams get the larger half. */
const beside = (spec: SlideSpec, p: Picture): DeckElement[] => {
  const { els, y } = heading(spec.title ?? "");
  const room = BOTTOM - y;
  // As wide as the picture can use, while the words keep enough space.
  const many = [spec.subtitle, spec.body, ...(spec.bullets ?? [])].filter(Boolean).length > 3;
  const pw = Math.round(Math.max(430, Math.min(many ? 590 : 660, (room - 36) * p.ratio + 36)));
  const tw = W - pw - 40;
  const left = spec.layout === "image-left";
  const [px, tx] = left ? [M, M + pw + 40] : [M + W - pw, M];
  const lines = [spec.subtitle, spec.body, ...(spec.bullets ?? [])].filter((x): x is string => !!x);
  els.push(...picture(p, px, y, pw, room, "image"));
  if (lines.length > 1) els.push(...rows(lines.map(parts), tx, y, tw, !!spec.numbered));
  else if (lines.length) {
    const s = share([{ t: lines[0], w: tw, h: room }], 32, 1.45), h = height(lines[0], s, tw, 1.45);
    els.push(makeText([tx, y + Math.max(0, (room - h) * 0.4), tw, h], lines[0], { role: "body", size: s, lineHeight: 1.45 }));
  }
  return els;
};

const gallery = (spec: SlideSpec, find: (src?: string) => Picture | undefined): DeckElement[] => {
  const items = spec.items ?? [];
  const { els, y } = heading(spec.title ?? "");
  const n = items.length, gap = 32, w = (W - gap * (n - 1)) / n;
  const hs = share(items.map((i) => ({ t: i.title ?? "", w, h: 62 })), 27, 1.18, true, 20), hh = Math.max(0, ...items.map((i) => height(i.title ?? "", hs, w, 1.18, true)));
  const bs = share(items.map((i) => ({ t: words(i), w, h: 104 })), 24, 1.32), bh = Math.max(0, ...items.map((i) => height(words(i), bs, w, 1.32)));
  const ph = BOTTOM - y - (hh || bh ? 18 : 0) - hh - bh;
  items.forEach((i, k) => {
    const x = M + k * (w + gap), p = find(i.image);
    if (p) els.push(...picture(p, x, y, w, ph, `item.${k}.image`));
    const align = { align: "center" as const };
    if (i.title) els.push(makeText([x, y + ph + 18, w, hh], i.title, { role: `item.${k}.title`, size: hs, bold: true, font: "heading", lineHeight: 1.18, ...align }));
    if (words(i)) els.push(makeText([x, y + ph + 18 + hh, w, bh], words(i), { role: `item.${k}.text`, size: bs, color: "muted", lineHeight: 1.32, ...align }));
  });
  return els;
};

/** Draws one rebuilt slide. Layouts that already use the whole slide are taken from the editor. */
export const drawSlide = (spec: SlideSpec, order: number, pictures: Picture[]): DeckSlide => {
  const find = (src?: string) => pictures.find((p) => p.src === src);
  // Columns leave half a slide empty; panels fill it.
  if (spec.layout === "columns" && spec.items) spec = { ...spec, layout: spec.items.length === 2 ? "comparison" : "cards" };
  const base = buildSlide(spec, order);
  const put = (type: SlideSpec["layout"], elements: DeckElement[]): DeckSlide => ({
    ...base, type, background: undefined,
    elements: elements.map((e) => { const r = { ...e, role: e.role ?? "decor" }; return { ...r, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.w), h: Math.round(r.h) } as DeckElement; }),
  });
  const one = find(spec.image);
  if ((spec.layout === "image-left" || spec.layout === "image-right") && one) return put(spec.layout, beside(spec, one));
  if (spec.layout === "images" && spec.items?.length) return put("images", gallery(spec, find));
  if (spec.layout === "bullets" || spec.layout === "text" || spec.layout === "process") {
    const items = spec.layout === "process" ? spec.items ?? [] : [spec.subtitle, spec.body, ...(spec.bullets ?? [])].filter((x): x is string => !!x).map(parts);
    const intro = spec.layout === "process" ? [spec.subtitle, spec.body].filter(Boolean).join(" ") : "";
    const { els, y } = heading(spec.title ?? "");
    if (items.length === 1 && !items[0].title) {
      const t = items[0].text ?? "", s = share([{ t, w: W, h: BOTTOM - y - 40 }], 38, 1.45), h = height(t, s, W, 1.45);
      return put("text", [...els, makeText([M, y + (BOTTOM - y - h) * 0.3, W, h], t, { role: "body", size: s, lineHeight: 1.45 }) as TextElement]);
    }
    if (items.length) {
      const ih = intro ? height(intro, 23, W, 1.35) : 0;
      return put(spec.layout === "process" ? "process" : "cards", [...els, ...(intro ? [makeText([M, y - 8, W, ih], intro, { role: "body", size: 23, color: "muted", lineHeight: 1.35 })] : []), ...rows(items, M, y + (ih ? ih + 10 : 0), W, spec.layout === "process" || !!spec.numbered)]);
    }
  }
  if (spec.layout === "cards" && spec.items?.length) {
    const intro = [spec.subtitle, spec.body, ...(spec.bullets ?? [])].filter(Boolean).join(" ");
    const { els, y } = heading(spec.title ?? "");
    const ih = intro ? height(intro, 23, W, 1.35) : 0;
    return put("cards", [...els, ...(intro ? [makeText([M, y - 8, W, ih], intro, { role: "body", size: 23, color: "muted", lineHeight: 1.35 })] : []), ...cards(spec.items, y + (ih ? ih + 10 : 0))]);
  }
  return base;
};
