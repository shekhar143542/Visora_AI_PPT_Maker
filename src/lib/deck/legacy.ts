import type { ContentItem, Slide } from "@/lib/types";
import type { DeckSlide } from "./types";
import type { SlideSpec, SpecItem } from "./spec";
import { buildSlide } from "./layouts";

/**
 * Decks made before the canvas editor store a tree of nested columns. Read the meaning out of
 * that tree and lay it out again. The original tree stays on the slide, so nothing is lost.
 */

const HEADINGS = ["title", "heading1", "heading2", "heading3", "heading4"];
// Stock picture the old templates used whenever there was no real image.
const isStock = (src: string) => src.includes("premium_photo-1729004379397") || src.includes("via.placeholder.com");

interface Block {
  kind: "heading" | "text" | "list" | "image" | "table" | "quote" | "group";
  rank?: number;
  text?: string;
  items?: string[];
  numbered?: boolean;
  src?: string;
  alt?: string;
  cells?: string[][];
  children?: Block[];
}

const kids = (c: ContentItem): ContentItem[] =>
  Array.isArray(c.content) ? (c.content as unknown[]).filter((x): x is ContentItem => !!x && typeof x === "object" && !Array.isArray(x)) : [];

const read = (c: ContentItem | undefined): Block[] => {
  if (!c || typeof c !== "object") return [];
  const text = typeof c.content === "string" ? c.content.trim() : "";
  if (HEADINGS.includes(c.type)) return text ? [{ kind: "heading", rank: HEADINGS.indexOf(c.type), text }] : [];
  switch (c.type) {
    case "image":
      return [{ kind: "image", src: isStock(text) ? "" : text, alt: c.alt }];
    case "blockquote":
    case "quote":
      return text ? [{ kind: "quote", text }] : [];
    case "bulletList":
    case "bulletedList":
    case "numberedList":
    case "todoList":
    case "tableOfContents": {
      const items = Array.isArray(c.content)
        ? (c.content as unknown[])
            .map((i) => (typeof i === "string" ? i : String((i as { text?: string; content?: string })?.text ?? (i as { content?: string })?.content ?? "")))
            .map((i) => i.replace(/^\[[ x]\]\s*/, "").trim()).filter(Boolean)
        : text ? text.split("\n") : [];
      return items.length ? [{ kind: "list", items, numbered: c.type === "numberedList" }] : [];
    }
    case "table": {
      const cells = Array.isArray(c.content) ? (c.content as unknown[]).filter(Array.isArray).map((r) => (r as unknown[]).map(String)) : [];
      return cells.length && cells.some((r) => r.some((x) => x.trim())) ? [{ kind: "table", cells }] : [];
    }
    case "codeBlock":
      return c.code || text ? [{ kind: "text", text: c.code || text }] : [];
    case "divider":
      return [];
    case "resizable-column": {
      const children = kids(c).map(read).filter((b) => b.length);
      // A heading above its own text is one group, not two side by side columns.
      const leaf = kids(c).every((k) => k.type !== "column" && k.type !== "resizable-column");
      const flat = children.flat();
      if (leaf && flat[0]?.kind === "heading" && flat.filter((b) => b.kind === "heading").length === 1)
        return [{ kind: "group", children: flat }];
      return children.map((b) => (b.length === 1 && b[0].kind === "group" ? b[0] : { kind: "group", children: b }));
    }
  }
  if (Array.isArray(c.content)) return kids(c).flatMap(read);
  return text ? [{ kind: "text", text }] : [];
};

const flatten = (blocks: Block[]): Block[] => blocks.flatMap((b) => (b.kind === "group" ? flatten(b.children!) : [b]));

const toItem = (blocks: Block[]): SpecItem => {
  const item: SpecItem = {};
  const texts: string[] = [];
  flatten(blocks).forEach((b) => {
    if (b.kind === "heading" && !item.title) item.title = b.text;
    else if (b.kind === "image" && item.image === undefined) {
      item.image = b.src;
      item.imagePrompt = b.alt;
    } else if (b.kind === "list") item.bullets = [...(item.bullets ?? []), ...b.items!];
    else if (b.kind === "table") texts.push(b.cells!.map((r) => r.join("  |  ")).join("\n"));
    else if (b.text) texts.push(b.text);
  });
  if (texts.length) item.text = texts.join("\n");
  return item;
};

export const legacyToSpec = (slide: Slide): SlideSpec => {
  const blocks = read(slide.content);
  const all = flatten(blocks);
  const pics = all.filter((b) => b.kind === "image");
  const groups = blocks.filter((b) => b.kind === "group");
  const groupItems = groups.map((g) => toItem(g.children!));
  const written = groupItems.filter((i) => i.title || i.text || i.bullets);
  const loose = blocks.filter((b) => b.kind !== "group");

  // Side by side columns that each say something.
  if (written.length >= 2 && (pics.length === 0 || pics.length >= 2) && written.length <= 6) {
    const o = toItem(loose);
    const tableBlock = loose.find((b) => b.kind === "table");
    if (!tableBlock) {
      const base = { title: o.title, body: o.text, bullets: o.bullets, items: written };
      if (pics.length >= 2) return { layout: "images", ...base };
      const lists = all.filter((b) => b.kind === "list");
      const numbered = lists.length > 0 && lists.every((b) => b.numbered);
      const asCards = written.length >= 3 || written.every((i) => i.title && (i.text?.length ?? 0) < 260);
      return { layout: asCards && !numbered ? "cards" : "columns", ...base, numbered };
    }
  }
  if (pics.length >= 2 && !written.length) {
    const o = toItem(loose.filter((b) => b.kind !== "image"));
    return { layout: "images", title: o.title ?? "", body: o.text, items: pics.slice(0, 6).map((p) => ({ image: p.src, imagePrompt: p.alt })) };
  }

  // Everything else reads as one column. The highest ranked heading becomes the title.
  const headings = all.filter((b) => b.kind === "heading");
  const top = headings.reduce<Block | undefined>((a, b) => (!a || b.rank! < a.rank! ? b : a), undefined);
  const rest = all.filter((b) => b !== top);
  const spec: SlideSpec = {
    layout: "text",
    title: top?.text,
    body: rest.filter((b) => ["text", "heading"].includes(b.kind)).map((b) => b.text).join("\n") || undefined,
    bullets: rest.filter((b) => b.kind === "list").flatMap((b) => b.items!),
    numbered: rest.some((b) => b.numbered),
  };
  if (!spec.bullets?.length) delete spec.bullets;
  // The old AI often saved slides with no words. Offer empty boxes to type in instead of a blank page.
  if (!spec.title && !spec.body && !spec.bullets) Object.assign(spec, { title: "", body: "" });
  const quote = rest.find((b) => b.kind === "quote");
  const cells = rest.find((b) => b.kind === "table")?.cells;

  if (cells) {
    const cols = Math.max(...cells.map((r) => r.length));
    return { ...spec, layout: "table", table: cells.map((r) => [...r, ...Array(cols - r.length).fill("")]) };
  }
  if (pics.length) {
    const imageFirst = all.findIndex((b) => b.kind === "image") === 0;
    if (quote) spec.body = [spec.body, `“${quote.text}”`].filter(Boolean).join("\n");
    return { ...spec, layout: imageFirst ? "image-left" : "image-right", image: pics[0].src, imagePrompt: pics[0].alt };
  }
  if (quote) return { ...spec, layout: "quote", quote: quote.text };
  if (spec.title && !spec.bullets && (spec.body?.length ?? 0) < 180) {
    // A long "title" is really a paragraph (common in imported files).
    if (spec.title.length > 170) return { layout: "text", body: [spec.title, spec.body].filter(Boolean).join("\n") };
    return { ...spec, layout: "title" };
  }
  return spec;
};

const isDeckSlide = (s: Slide): s is DeckSlide => Array.isArray((s as DeckSlide).elements);

export const toDeckSlide = (slide: Slide, order = slide.slideOrder ?? 0): DeckSlide => {
  if (isDeckSlide(slide)) return { ...slide, slideOrder: order };
  const built = buildSlide(legacyToSpec(slide), order);
  return { ...built, id: slide.id || built.id, slideName: slide.slideName || built.slideName, content: slide.content ?? built.content };
};

/** Accepts whatever is stored in the database and always returns valid slides in order. */
export const toDeck = (raw: unknown): DeckSlide[] => {
  let data = raw;
  if (typeof data === "string") {
    // Older versions sometimes saved the array as a JSON string.
    try { data = JSON.parse(data); } catch { return []; }
  }
  if (!Array.isArray(data)) return [];
  const seen = new Set<string>();
  return (data as Slide[])
    .filter((s) => s && typeof s === "object" && s.type !== ("skeleton" as string))
    .map((s, i) => ({ s, k: typeof s.slideOrder === "number" ? s.slideOrder : i, i }))
    .sort((a, b) => a.k - b.k || a.i - b.i)
    .map(({ s }, i) => {
      const slide = toDeckSlide(s, i);
      if (seen.has(slide.id)) slide.id = `${slide.id}-${i}`; // the AI used to repeat ids
      seen.add(slide.id);
      return slide;
    });
};

