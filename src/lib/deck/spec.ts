import type { ChartKind } from "./types";

export const LAYOUTS = [
  "title", "section", "text", "bullets", "image-left", "image-right", "image-full", "columns",
  "cards", "images", "stats", "process", "timeline", "comparison", "quote", "table", "chart", "closing",
] as const;
export type LayoutName = (typeof LAYOUTS)[number];

export interface SpecItem {
  title?: string;
  text?: string;
  bullets?: string[];
  /** Big number for "stats", date for "timeline". */
  value?: string;
  icon?: string;
  image?: string;
  imagePrompt?: string;
}

/** What a slide says, independent of how it looks. The AI writes this; layouts.ts designs it. */
export interface SlideSpec {
  layout: LayoutName;
  title?: string;
  subtitle?: string;
  body?: string;
  bullets?: string[];
  numbered?: boolean;
  items?: SpecItem[];
  quote?: string;
  author?: string;
  table?: string[][];
  chart?: { type: ChartKind; labels: string[]; series: { name: string; values: number[] }[]; origin?: "sample" | "ai" };
  image?: string;
  imagePrompt?: string;
  notes?: string;
}

const str = (v: unknown, max = 900): string | undefined =>
  typeof v === "string" && v.trim()
    ? v.trim().slice(0, max)
    : typeof v === "number"
      ? String(v)
      : undefined;
const list = (v: unknown, max: number): string[] | undefined => {
  if (!Array.isArray(v)) return undefined;
  const out = v.map((x) => str(x, 400)).filter((x): x is string => !!x).slice(0, max);
  return out.length ? out : undefined;
};
const CHARTS: ChartKind[] = ["column", "bar", "line", "area", "pie", "doughnut", "radar"];

/** Never trust model output: keep what is well formed and choose a layout that fits it. */
export const normalizeSpec = (raw: unknown): SlideSpec => {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const items = Array.isArray(r.items)
    ? r.items
        .filter((i): i is Record<string, unknown> => !!i && typeof i === "object")
        .map((i): SpecItem => ({
          title: str(i.title, 120), text: str(i.text, 500), bullets: list(i.bullets, 6),
          value: str(i.value, 24), icon: str(i.icon, 40), imagePrompt: str(i.imagePrompt),
        }))
        .filter((i) => i.title || i.text || i.value || i.bullets)
        .slice(0, 6)
    : undefined;

  let table: string[][] | undefined;
  if (Array.isArray(r.table)) {
    const rows = r.table.filter(Array.isArray).slice(0, 9)
      .map((row) => (row as unknown[]).slice(0, 6).map((c) => String(c ?? "").slice(0, 120)));
    const cols = Math.max(0, ...rows.map((x) => x.length));
    if (rows.length > 1 && cols > 0) table = rows.map((x) => [...x, ...Array(cols - x.length).fill("")]);
  }

  let chart: SlideSpec["chart"];
  const c = r.chart as Record<string, unknown> | undefined;
  if (c && Array.isArray(c.labels) && Array.isArray(c.series)) {
    const labels = c.labels.map(String).slice(0, 12);
    const series = c.series
      .filter((s): s is Record<string, unknown> => !!s && Array.isArray((s as Record<string, unknown>).values))
      .slice(0, 4)
      .map((s, i) => ({
        name: str(s.name, 40) ?? `Series ${i + 1}`,
        values: labels.map((_, k) => {
          const n = Number((s.values as unknown[])[k]);
          return Number.isFinite(n) ? n : 0;
        }),
      }));
    if (labels.length && series.length)
      chart = { type: CHARTS.includes(c.type as ChartKind) ? (c.type as ChartKind) : "column", labels, series, origin: "ai" };
  }

  const spec: SlideSpec = {
    layout: LAYOUTS.includes(r.layout as LayoutName) ? (r.layout as LayoutName) : "bullets",
    title: str(r.title, 160), subtitle: str(r.subtitle, 260), body: str(r.body, 1200),
    bullets: list(r.bullets, 8), numbered: r.numbered === true, items: items?.length ? items : undefined,
    quote: str(r.quote, 400), author: str(r.author, 100), table, chart,
    imagePrompt: str(r.imagePrompt), notes: str(r.notes, 2000),
  };
  const needsItems: LayoutName[] = ["columns", "cards", "images", "stats", "process", "timeline", "comparison"];
  if (spec.layout === "chart" && !chart) spec.layout = table ? "table" : items?.length ? "cards" : "bullets";
  if (spec.layout === "table" && !table) spec.layout = items?.length ? "cards" : "bullets";
  if (spec.layout === "quote" && !spec.quote) spec.layout = "text";
  if (needsItems.includes(spec.layout) && !spec.items) spec.layout = spec.imagePrompt ? "image-right" : "bullets";
  if (spec.layout === "stats" && !spec.items?.some((i) => i.value)) spec.layout = "cards";
  return spec;
};
