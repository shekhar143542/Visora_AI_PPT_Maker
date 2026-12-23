import type { DeckElement, DeckSlide } from "@/lib/deck/types";
import { buildSlide, LAYOUT_SAMPLES } from "@/lib/deck/layouts";
import { LAYOUTS, normalizeSpec, type LayoutName, type SlideSpec, type SpecItem } from "@/lib/deck/spec";
import { MARK } from "./partial";

/**
 * A slide that is still being written. The layout is worked out with stand-in text where words are
 * missing, so the design is in place from the first moment and hardly moves while the text arrives.
 */

const WORDS = "calm words take this place until the real ones are written here for you to read ";
const filler = (n: number) => WORDS.repeat(Math.ceil(n / WORDS.length)).slice(0, Math.max(4, n)).trimEnd();

/** Finished text stays as it is. Missing or unfinished text gets stand-in words behind the mark. */
const pend = (v: string | undefined, length: number): string => {
  if (v === undefined) return MARK + filler(length);
  if (!v.includes(MARK)) return v;
  const real = v.replace(MARK, "").replace(/\*\*(?=[^*]*$)/, "");
  return real + MARK + filler(length - real.length);
};
const listOf = (v: string[] | undefined, count: number, length: number) => Array.from({ length: Math.max(count, v?.length ?? 0) }, (_, i) => pend(v?.[i], length));

const ITEMS: Partial<Record<LayoutName, { count: number; fields: Partial<Record<"value" | "title" | "text", number>>; bullets?: number }>> = {
  cards: { count: 3, fields: { title: 16, text: 95 } }, columns: { count: 2, fields: { title: 18, text: 130 } }, images: { count: 3, fields: { title: 16, text: 60 } },
  stats: { count: 3, fields: { value: 3, title: 16, text: 60 } }, process: { count: 4, fields: { title: 14, text: 80 } }, timeline: { count: 4, fields: { value: 4, title: 14, text: 70 } },
  comparison: { count: 2, fields: { title: 14 }, bullets: 3 },
};
const TITLE = 34;

export const draftSpec = (raw: Record<string, unknown>): SlideSpec | null => {
  const layout = raw.layout as LayoutName;
  if (!LAYOUTS.includes(layout)) return null;
  const s = normalizeSpec(raw);
  const count = Math.max(0, Math.min(8, Math.round(Number(raw.count)) || 0));
  s.layout = layout;
  if (layout !== "quote") s.title = pend(s.title, TITLE);

  const shape = ITEMS[layout];
  if (shape) {
    const have = s.items ?? [];
    s.items = Array.from({ length: Math.min(6, Math.max(layout === "comparison" ? 2 : count || shape.count, have.length)) }, (_, i): SpecItem => {
      const item: SpecItem = { ...have[i] };
      // A column may hold bullets in place of text. Do not promise both.
      const bullets = item.bullets?.length ? item.bullets : undefined;
      (Object.keys(shape.fields) as ("value" | "title" | "text")[]).forEach((k) => { if (!(k === "text" && bullets)) item[k] = pend(item[k], shape.fields[k]!); });
      if (shape.bullets) item.bullets = listOf(bullets, shape.bullets, 34);
      else if (bullets) item.bullets = bullets.map((b) => pend(b, 34));
      if (item.icon?.includes(MARK)) item.icon = undefined;
      return item;
    });
  }
  switch (layout) {
    case "title": case "section": case "closing": case "image-full": s.subtitle = pend(s.subtitle, 52); break;
    case "text": s.body = pend(s.body, 260); break;
    case "bullets": s.bullets = listOf(s.bullets, count || 4, 62); break;
    case "image-left": case "image-right":
      if (s.body && !s.bullets) s.body = pend(s.body, 160);
      else if (!s.body || s.bullets) s.bullets = listOf(s.bullets, count || 3, 52);
      break;
    case "quote": s.quote = pend(s.quote, 110); s.author = pend(s.author, 14); break;
    case "chart": s.body = pend(s.body, 110); s.chart ??= LAYOUT_SAMPLES.chart.chart; break;
    case "table": s.table = s.table ? s.table.map((r) => r.map((c) => (c.includes(MARK) ? pend(c, 12) : c))) : Array.from({ length: 4 }, () => Array.from({ length: 3 }, () => MARK + filler(12))); break;
  }
  if (layout === "title") s.imagePrompt = "art";
  return s;
};

export type LiveSlide = DeckSlide & { done: boolean };

/** Names that stay the same between rebuilds, so elements glide to a new place and are not redrawn. */
export const keysOf = (els: DeckElement[]): string[] => {
  const seen = new Map<string, number>();
  return els.map((e) => {
    const role = `${e.role ?? "x"}:${e.type}`;
    const n = seen.get(role) ?? 0;
    seen.set(role, n + 1);
    return `${role}:${n}`;
  });
};

export const draftSlide = (raw: Record<string, unknown>, index: number): LiveSlide | null => {
  const spec = draftSpec(raw);
  return spec && { ...buildSlide(spec, index), id: `live-${index}`, done: false };
};
export const finalSlide = (raw: Record<string, unknown>, index: number, outline: string, images: Map<string, string | null>): LiveSlide => {
  const spec = completeSpec(raw, outline);
  spec.image = images.get(`${index}`) ?? undefined;
  spec.items?.forEach((it, k) => { it.image = images.get(`${index}.${k}`) ?? undefined; });
  return { ...buildSlide(spec, index), id: `live-${index}`, done: true };
};

/** Shared with the server, so what people watch is exactly what is saved. */
export const completeSpec = (raw: unknown, outline: string): SlideSpec => {
  const s = normalizeSpec(raw);
  if (s.layout !== "quote") s.title ??= outline;
  return s;
};

/** Pictures a finished slide asks for. */
export const picturesOf = (s: SlideSpec): { item?: number; prompt: string; portrait: boolean }[] => {
  if (s.imagePrompt && ["title", "image-left", "image-right", "image-full"].includes(s.layout)) return [{ prompt: s.imagePrompt, portrait: s.layout !== "image-full" }];
  if (s.layout === "images") return (s.items ?? []).flatMap((it, item) => (it.imagePrompt ? [{ item, prompt: it.imagePrompt, portrait: false }] : []));
  return [];
};
