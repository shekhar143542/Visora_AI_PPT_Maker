import type { ChartKind } from "@/lib/deck/types";
import type { SlideSpec } from "@/lib/deck/spec";

/** Short forms for writing template slides. */
type Row = [title: string, text: string, extra?: string];
const art = (name: string) => `art:${name}`;

export const cover = (title: string, subtitle: string, picture: string): SlideSpec => ({ layout: "title", title, subtitle, image: art(picture) });
export const section = (title: string, subtitle: string): SlideSpec => ({ layout: "section", title, subtitle });
export const close = (title: string, subtitle: string): SlideSpec => ({ layout: "closing", title, subtitle });
export const cards = (title: string, ...rows: Row[]): SlideSpec => ({ layout: "cards", title, items: rows.map(([t, text, icon]) => ({ title: t, text, icon })) });
export const cols = (title: string, ...rows: Row[]): SlideSpec => ({ layout: "columns", title, items: rows.map(([t, text]) => ({ title: t, text })) });
export const steps = (title: string, ...rows: Row[]): SlideSpec => ({ layout: "process", title, items: rows.map(([t, text]) => ({ title: t, text })) });
/** value, title, text */
export const line = (title: string, ...rows: [string, string, string][]): SlideSpec => ({ layout: "timeline", title, items: rows.map(([value, t, text]) => ({ value, title: t, text })) });
export const stats = (title: string, ...rows: [string, string, string][]): SlideSpec => ({ layout: "stats", title, items: rows.map(([value, t, text]) => ({ value, title: t, text })) });
export const versus = (title: string, a: [string, ...string[]], b: [string, ...string[]]): SlideSpec => ({
  layout: "comparison", title, items: [a, b].map(([t, ...bullets]) => ({ title: t, bullets })),
});
export const left = (title: string, picture: string, body: string | string[]): SlideSpec => side("image-left", title, picture, body);
export const right = (title: string, picture: string, body: string | string[]): SlideSpec => side("image-right", title, picture, body);
const side = (layout: "image-left" | "image-right", title: string, picture: string, body: string | string[]): SlideSpec => ({
  layout, title, image: art(picture), ...(Array.isArray(body) ? { bullets: body } : { body }),
});
export const quote = (text: string, author: string): SlideSpec => ({ layout: "quote", quote: text, author });
export const grid = (title: string, ...rows: string[][]): SlideSpec => ({ layout: "table", title, table: rows });
/** Numbers are examples, so the editor labels them until they are replaced. */
export const graph = (title: string, type: ChartKind, labels: string[], series: Record<string, number[]>, body?: string): SlideSpec => ({
  layout: "chart", title, body, chart: { type, labels, series: Object.entries(series).map(([name, values]) => ({ name, values })), origin: "sample" },
});
export const gallery = (title: string, ...rows: [string, string, string][]): SlideSpec => ({
  layout: "images", title, items: rows.map(([t, text, picture]) => ({ title: t, text, image: art(picture) })),
});
