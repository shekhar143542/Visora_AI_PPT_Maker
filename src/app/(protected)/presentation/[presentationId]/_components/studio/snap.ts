import { SLIDE_H, SLIDE_W, type DeckElement } from "@/lib/deck/types";

export interface Guide { axis: "x" | "y"; at: number }
interface Rect { x: number; y: number; w: number; h: number }

export const bounds = (els: Rect[]): Rect => {
  const x = Math.min(...els.map((e) => e.x));
  const y = Math.min(...els.map((e) => e.y));
  return { x, y, w: Math.max(...els.map((e) => e.x + e.w)) - x, h: Math.max(...els.map((e) => e.y + e.h)) - y };
};

const lines = (others: DeckElement[]) => ({
  x: [0, 80, SLIDE_W / 2, SLIDE_W - 80, SLIDE_W, ...others.flatMap((e) => [e.x, e.x + e.w / 2, e.x + e.w])],
  y: [0, 64, SLIDE_H / 2, SLIDE_H - 64, SLIDE_H, ...others.flatMap((e) => [e.y, e.y + e.h / 2, e.y + e.h])],
});

const closest = (points: number[], targets: number[], within: number) => {
  let best: { delta: number; at: number } | null = null;
  for (const p of points) for (const t of targets) {
    const delta = t - p;
    if (Math.abs(delta) <= within && (!best || Math.abs(delta) < Math.abs(best.delta))) best = { delta, at: t };
  }
  return best;
};

/** How far to nudge a moving box so that it lines up with the slide or with its neighbours. */
export const snapMove = (r: Rect, others: DeckElement[], within: number) => {
  const l = lines(others);
  const x = closest([r.x, r.x + r.w / 2, r.x + r.w], l.x, within);
  const y = closest([r.y, r.y + r.h / 2, r.y + r.h], l.y, within);
  const guides: Guide[] = [];
  if (x) guides.push({ axis: "x", at: x.at });
  if (y) guides.push({ axis: "y", at: y.at });
  return { dx: x?.delta ?? 0, dy: y?.delta ?? 0, guides };
};

export const snapEdge = (axis: "x" | "y", at: number, others: DeckElement[], within: number) =>
  closest([at], lines(others)[axis], within);
