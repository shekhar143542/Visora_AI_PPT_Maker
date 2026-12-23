import type { ChartElement, DeckElement, DeckSlide, ImageElement, ShapeElement, TableElement, TextElement } from "./types";
import { hasText } from "./types";
import type { LayoutName, SlideSpec, SpecItem } from "./spec";
import { buildSlide, LAYOUT_SAMPLES } from "./layouts";
import { chartToGrid, gridToChart, withHeaders } from "./data";
import { isEmptyText, plainText } from "./text";

/** Read the content back out of a slide, including the user's edits, so it can be laid out again. */

const markdown = (e: TextElement | ShapeElement) =>
  e.paras.map((p) => p.map((r) => (r.b && !e.bold && r.t.trim() ? `**${r.t}**` : r.t)).join("")).join("\n").trim();

/** Slides without tags (made by hand, or saved earlier): guess from size and position. */
const guessRoles = (els: DeckElement[]): DeckElement[] => {
  const texts = els.filter((e): e is TextElement | ShapeElement => hasText(e) && !isEmptyText(e.paras));
  const title = texts.reduce<TextElement | ShapeElement | null>((a, b) => (!a || b.size > a.size || (b.size === a.size && b.y < a.y) ? b : a), null);
  return els.map((e) => ({
    ...e,
    role: e === title ? "title" : e.type === "image" ? "image" : e.type === "chart" ? "chart" : e.type === "table" ? "table"
      : hasText(e) && !isEmptyText(e.paras) ? (e.list === "bullet" || e.list === "number" ? "bullets" : "body")
        : e.type === "video" ? undefined : "decor",
  }));
};

const TAGGED = /^(title|body|bullets|image|chart|table|quote|author|item\.)/;

export const readSpec = (slide: DeckSlide): { spec: SlideSpec; kept: DeckElement[] } => {
  const els = slide.elements.some((e) => e.role && TAGGED.test(e.role)) ? slide.elements : guessRoles(slide.elements);
  const spec: SlideSpec = { layout: "text", notes: slide.notes };
  const items: SpecItem[] = [];
  const kept: DeckElement[] = [];
  const split = (e: TextElement | ShapeElement) => {
    const lines = markdown(e).split("\n").filter((l) => l.trim());
    const listed = e.list === "bullet" || e.list === "number";
    return { bullets: lines.filter((l) => listed || /^•\s/.test(l)).map((l) => l.replace(/^•\s*/, "")), text: listed ? "" : lines.filter((l) => !/^•\s/.test(l)).join("\n") };
  };
  const bodies: string[] = [];
  const images: ImageElement[] = [];
  [...els].sort((a, b) => a.y - b.y || a.x - b.x).forEach((e) => {
    const role = e.role;
    if (!role) { kept.push(e); return; }
    const item = role.match(/^item\.(\d+)\.(\w+)$/);
    if (item) {
      const it = (items[+item[1]] ??= {});
      if (item[2] === "image" && e.type === "image") { it.image = e.src; it.imagePrompt = e.alt; }
      else if (item[2] === "icon" && e.type === "icon") it.icon = e.icon;
      else if (hasText(e)) {
        if (item[2] === "text") {
          const { bullets, text } = split(e);
          if (bullets.length) it.bullets = [...(it.bullets ?? []), ...bullets];
          if (text) it.text = [it.text, text].filter(Boolean).join("\n");
        } else if (item[2] === "title" || item[2] === "value") it[item[2]] = markdown(e) || undefined;
      }
      return;
    }
    if (e.type === "image" && role === "image") images.push(e);
    else if (e.type === "chart" && role === "chart") spec.chart = { type: e.chart, labels: e.labels, series: e.series, origin: e.origin };
    else if (e.type === "table" && role === "table") spec.table = e.cells;
    else if (hasText(e)) {
      if (role === "title") spec.title = markdown(e).replace(/\*\*/g, "");
      else if (role === "quote") spec.quote = plainText(e.paras).trim();
      else if (role === "author") spec.author = plainText(e.paras).replace(/^—\s*/, "").trim();
      else if (role === "body" || role === "bullets") {
        const { bullets, text } = split(e);
        if (bullets.length) spec.bullets = [...(spec.bullets ?? []), ...bullets];
        if (e.list === "number") spec.numbered = true;
        if (text) bodies.push(text);
      }
    }
  });
  if (bodies.length) spec.body = bodies.join("\n");
  if (images.length) { spec.image = images[0].src; spec.imagePrompt = images[0].alt; }
  kept.push(...images.slice(1));
  const real = items.filter((i) => i && (i.title || i.text || i.bullets || i.value || i.image));
  if (real.length) spec.items = real;
  return { spec, kept };
};

const NEEDS_ITEMS: LayoutName[] = ["columns", "cards", "images", "stats", "process", "timeline", "comparison"];
const KEEPS_IMAGE: LayoutName[] = ["title", "image-left", "image-right", "image-full"];

/** One style for all lines, so that cards in a row match. */
const toItems = (lines: string[]): SpecItem[] => {
  const parts = lines.map((l) => l.match(/^\**([^:–—]{2,48}?)\**\s*[:–—]\s+(.+)$/));
  if (parts.every(Boolean)) return parts.map((m) => ({ title: m![1].trim(), text: m![2].trim() }));
  return lines.every((l) => l.length <= 60) ? lines.map((title) => ({ title })) : lines.map((text) => ({ text }));
};

/** Reshape content for another layout without dropping any of the words. */
export const adaptSpec = (from: SlideSpec, layout: LayoutName): SlideSpec => {
  const s: SlideSpec = { ...from, layout };
  if (NEEDS_ITEMS.includes(layout)) {
    if (!s.items) {
      const lines = s.bullets ?? (s.body ? s.body.split(/\n|(?<=[.!?])\s+(?=[A-Z])/) : []).map((l) => l.trim()).filter(Boolean);
      if (lines.length > 1) {
        s.items = toItems(lines).slice(0, 6);
        if (lines.length > 6) s.items[5] = { text: lines.slice(5).join("\n") };
        if (s.bullets) s.bullets = undefined; else s.body = undefined;
      } else s.items = LAYOUT_SAMPLES[layout].items;
    }
    if (layout === "stats") s.items = s.items!.map((i) => ({ ...i, value: i.value ?? (`${i.title ?? ""} ${i.text ?? ""}`.match(/[$€£₹]?\d[\d,.]*\s?[%xKMB+]?/)?.[0].trim() || "—") }));
    if (layout === "comparison" && s.items!.length > 2) {
      // Two sides only: share the points out between them.
      const half = Math.ceil(s.items!.length / 2);
      const side = (list: SpecItem[], title: string): SpecItem => ({ title, bullets: list.flatMap((i) => [[i.value, i.title, i.text].filter(Boolean).join(": "), ...(i.bullets ?? [])]).filter(Boolean) });
      s.items = [side(s.items!.slice(0, half), "Option A"), side(s.items!.slice(half), "Option B")];
    }
  } else if (s.items) {
    if (layout === "table") {
      s.table ??= [["Topic", "Details"], ...s.items.map((i) => [[i.value, i.title].filter(Boolean).join(" "), [i.text, ...(i.bullets ?? [])].filter(Boolean).join("; ")])];
    } else {
      s.bullets = [...(s.bullets ?? []), ...s.items.map((i) => [[i.value, i.title].filter(Boolean).join(" "), [i.text, ...(i.bullets ?? [])].filter(Boolean).join("; ")].filter(Boolean).map((x, k) => (k ? x : `${x}`)).join(": "))];
    }
    s.image ??= s.items.find((i) => i.image)?.image;
    s.items = undefined;
  }
  if (layout === "chart" && !s.chart) {
    const data = s.table && gridToChart(withHeaders(s.table));
    s.chart = data ? { type: "column", ...data } : LAYOUT_SAMPLES.chart.chart;
  }
  if (layout === "table" && !s.table) s.table = s.chart ? chartToGrid(s.chart) : s.bullets ? [["No.", "Point"], ...s.bullets.map((b, i) => [String(i + 1), b])] : LAYOUT_SAMPLES.table.table;
  if (layout === "table" && from.items) s.bullets = from.bullets;
  if (layout === "table" && !from.table && !from.items && !from.chart && from.bullets) s.bullets = undefined;
  if (layout === "quote" && !s.quote) {
    s.quote = s.body ?? s.title ?? "";
    if (s.body) s.body = undefined; else s.title = undefined;
  }
  if (layout !== "quote" && s.quote) {
    s.body = [s.body, `“${s.quote}”${s.author ? ` — ${s.author}` : ""}`].filter(Boolean).join("\n");
    s.quote = s.author = undefined;
  }
  s.title ??= layout === "quote" ? undefined : "";
  return s;
};

/** What a switch would leave out, so the user can be told. */
export const droppedBy = (spec: SlideSpec, layout: LayoutName): string | null => {
  if (spec.image && !KEEPS_IMAGE.includes(layout) && layout !== "images") return "picture";
  if (spec.chart && !["chart", "table"].includes(layout)) return "chart";
  if (spec.table && !["chart", "table"].includes(layout)) return "table";
  return null;
};

const FULL = (e: DeckElement) => e.h >= 700 || e.w >= 1270;
const overlaps = (a: DeckElement, b: DeckElement) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

/** Squeeze elements towards the top edge. Widths stay, so text only gets more room to wrap. */
const squash = (els: DeckElement[], top: number, k: number): DeckElement[] =>
  els.map((e) => ({
    ...e, y: Math.round(top + (e.y - top) * k), h: Math.max(2, Math.round(e.h * k)),
    ...("size" in e && { size: Math.max(9, Math.round(e.size * k * 10) / 10) }),
    // Round and square things keep their shape.
    ...((e.type === "icon" || (e.type === "shape" && Math.abs(e.w - e.h) < 2)) && { w: Math.max(2, Math.round(e.w * k)) }),
  }) as DeckElement);

/** Make room for what the user added: the layout moves up and the additions go underneath. */
const makeRoom = (layout: DeckElement[], kept: DeckElement[]): DeckElement[] => {
  const text = layout.filter((e) => e.role !== "decor" && !FULL(e));
  if (!kept.some((k) => !FULL(k) && text.some((t) => overlaps(k, t)))) return [...layout, ...kept];
  const body = layout.filter((e) => !FULL(e) && e.y >= 0 && e.role !== "title" && !(e.role === "decor" && e.h <= 8 && e.w <= 90));
  if (!body.length) return [...layout, ...kept];
  const top = Math.min(...body.map((e) => e.y));
  const bodyH = Math.max(...body.map((e) => e.y + e.h)) - top;
  const keptTop = Math.min(...kept.map((e) => e.y));
  const keptH = Math.max(...kept.map((e) => e.y + e.h)) - keptTop;
  const gap = 26;
  const room = 696 - top - gap;
  // Share the space by need, but never shrink either side to nothing.
  const k = Math.min(1, room / (bodyH + keptH));
  const upper = squash(body, top, k);
  const start = Math.max(...upper.map((e) => e.y + e.h)) + gap;
  const lower = squash(kept.map((e) => ({ ...e, y: e.y - keptTop + start })), start, k);
  return [...layout.map((e) => upper[body.indexOf(e)] ?? e), ...lower];
};

/** Same slide, new content and layout. Anything the user added by hand stays on top. */
export const rebuild = (slide: DeckSlide, spec: SlideSpec, kept: DeckElement[]): DeckSlide => {
  const next = buildSlide(spec, slide.slideOrder);
  // Keep the look the user gave to a chart or table.
  const old = (type: string) => slide.elements.find((e) => e.type === type);
  const elements = next.elements.map((e) => {
    const was = old(e.type);
    if (was && e.type === "chart") return { ...(was as ChartElement), x: e.x, y: e.y, w: e.w, h: e.h, role: "chart", labels: e.labels, series: e.series, chart: e.chart, origin: e.origin };
    if (was && e.type === "table") return { ...e, header: (was as TableElement).header };
    return e;
  });
  return { ...slide, type: next.type, slideName: next.slideName, elements: kept.length ? makeRoom(elements, kept) : elements, background: next.background ?? (slide.background?.image ? slide.background : undefined), notes: spec.notes ?? slide.notes };
};

export const relayout = (slide: DeckSlide, layout: LayoutName): DeckSlide => {
  const { spec, kept } = readSpec(slide);
  return rebuild(slide, adaptSpec(spec, layout), kept);
};
