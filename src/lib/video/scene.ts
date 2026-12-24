import { toCanvases } from "@/lib/deck/export";
import { plainText } from "@/lib/deck/text";
import { hasText, SLIDE_H, SLIDE_W, type DeckElement, type DeckSlide } from "@/lib/deck/types";
import type { Theme } from "@/lib/types";
import { weigh } from "./timing";
import type { Cue } from "./types";

/** A piece of a slide that appears on its own. */
export interface Piece { canvas: HTMLCanvasElement; x: number; y: number; w: number; h: number; at: number }
export interface Scene { full: HTMLCanvasElement; base: HTMLCanvasElement; pieces: Piece[]; done: number }
export const REVEAL = 0.55;

const area = (e: { w: number; h: number }) => Math.max(1, e.w) * Math.max(1, e.h);
const shared = (a: DeckElement, b: DeckElement) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
const wordsOf = (e: DeckElement) => (hasText(e) ? plainText(e.paras) : e.type === "table" ? e.cells.flat().join(" ") : e.type === "chart" ? [e.title, ...e.labels, ...e.series.map((s) => s.name)].join(" ") : "");
const tokens = (s: string) => new Set((s.toLowerCase().match(/[\p{L}\p{M}\p{N}]{3,}/gu) ?? []).map((w) => w.slice(0, 6)));

const itemOf = (e: DeckElement) => e.role?.match(/^item\.\d+/)?.[0];
const across = (a: DeckElement, b: DeckElement) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
/** Stands in a row with others of its kind, such as one of four steps. */
const inRow = (e: DeckElement, all: DeckElement[]) => all.some((o) => o !== e && o.type === e.type && Math.abs(o.y - e.y) < 12 && Math.abs(o.w - e.w) < 0.15 * e.w && across(o, e) < 0);
/** The heading, text and number of one column, read from top to bottom. */
const sameColumn = (a: DeckElement, b: DeckElement) => {
  const [up, low] = a.y <= b.y ? [a, b] : [b, a], gap = low.y - (up.y + up.h);
  return gap < 46 && gap > -Math.min(a.h, b.h) && Math.abs(a.x - b.x) < 24;
};

/** Elements that belong together appear together: a card and its text, or the number, heading and text of one step. */
const groupsOf = (all: DeckElement[]): DeckElement[][] => {
  const home = all.map((_, i) => i);
  const top = (i: number): number => (home[i] === i ? i : (home[i] = top(home[i])));
  const row = all.map((e) => inRow(e, all));
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j];
    if ((itemOf(a) && itemOf(a) === itemOf(b)) || (row[i] && row[j] && sameColumn(a, b)) || (a.group && a.group === b.group) || shared(a, b) > 0.55 * Math.min(area(a), area(b))) home[top(j)] = top(i);
  }
  const m = new Map<number, DeckElement[]>();
  all.forEach((e, i) => m.set(top(i), [...(m.get(top(i)) ?? []), e]));
  return [...m.values()];
};

/** When a piece appears: as its words are spoken, never before an earlier piece, and never late. */
const timesFor = (texts: string[], cues: Cue[], lead: number, length: number): number[] => {
  const spoken = cues.map((c) => ({ at: c.start + lead, words: tokens(c.text) }));
  const latest = Math.max(0.6, length * 0.7);
  let last = 0;
  const parts = texts.map(tokens);
  // A narration in another language shares no words with the slide. Then the pieces follow the sentences in order.
  const foreign = !parts.slice(1).some((own) => spoken.some((s) => [...own].some((w) => /\p{L}/u.test(w) && s.words.has(w))));
  return texts.map((_, i) => {
    if (i === 0) return (last = 0.12);
    const own = parts[i];
    let best = 0, at = -1;
    if (foreign && spoken.length > 1) { best = 1; at = spoken[Math.min(spoken.length - 1, Math.floor((i * spoken.length) / texts.length))].at; }
    else if (own.size) for (const s of spoken) {
      let n = 0;
      own.forEach((w) => { if (s.words.has(w)) n++; });
      const score = n / Math.min(own.size, 6);
      if (score > best + 0.12) { best = score; at = s.at; }
    }
    const time = best >= 0.3 ? at - 0.3 : last + 0.22;
    // The first thing under the title comes early, so the slide is never empty for long.
    if (i === 1 && time > 3.2) return (last = 3.2);
    return (last = Math.min(latest, Math.max(time, last + 0.14)));
  });
};

const crop = (from: HTMLCanvasElement, k: number, x: number, y: number, w: number, h: number) => {
  const x0 = Math.max(0, x), y0 = Math.max(0, y), x1 = Math.min(SLIDE_W, x + w), y1 = Math.min(SLIDE_H, y + h);
  if (x1 - x0 < 2 || y1 - y0 < 2) return null;
  const c = Object.assign(document.createElement("canvas"), { width: Math.round((x1 - x0) * k), height: Math.round((y1 - y0) * k) });
  c.getContext("2d")!.drawImage(from, -x0 * k, -y0 * k);
  return { canvas: c, x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
};

/** Draws a slide once as a whole and once in its pieces. */
export const drawScene = async (slide: DeckSlide, theme: Theme, k: number, animate: boolean, cues: Cue[], lead: number, length: number): Promise<Scene> => {
  const still = (el: DeckElement) => el.locked || (el.type === "shape" && Math.min(el.w, el.h) <= 8 && !wordsOf(el).trim()) || area(el) > 0.6 * SLIDE_W * SLIDE_H;
  const moving = animate ? slide.elements.filter((e) => !still(e) && !(hasText(e) && e.type === "text" && !plainText(e.paras).trim())) : [];
  if (!moving.length || length < 1.5) {
    const [full] = await toCanvases([slide], theme, k);
    return { full, base: full, pieces: [], done: 0 };
  }
  let groups = groupsOf(moving);
  const size = (g: DeckElement[]) => Math.max(0, ...g.filter(hasText).map((e) => e.size));
  const place = (g: DeckElement[]) => ({ x: Math.min(...g.map((e) => e.x)), y: Math.min(...g.map((e) => e.y)) });
  // The largest text in the upper half is the title. Everything else follows in reading order.
  const title = [...groups].filter((g) => place(g).y < SLIDE_H * 0.62).sort((a, b) => size(b) - size(a))[0];
  groups.sort((a, b) => { if (a === title) return -1; if (b === title) return 1; const p = place(a), q = place(b); return Math.abs(p.y - q.y) > 48 ? p.y - q.y : p.x - q.x; });
  // Many small pieces would flicker, so the last ones share a turn.
  if (groups.length > 9) groups = [...groups.slice(0, 8), groups.slice(8).flat()];
  const fixed = new Set(moving);
  const order = new Map(slide.elements.map((e, i) => [e, i]));
  const bare = (els: DeckElement[], i: number): DeckSlide => ({ ...slide, id: `${slide.id}-piece-${i}`, background: { color: "none" }, footer: undefined, elements: [...els].sort((a, b) => order.get(a)! - order.get(b)!) });
  const lines: number[][] = groups.map(() => []);
  const canvases = await toCanvases([slide, { ...slide, id: `${slide.id}-base`, elements: slide.elements.filter((e) => !fixed.has(e)) }, ...groups.map(bare)], theme, k, undefined, (node, i) => {
    const g = groups[i - 2];
    // A list appears line by line. Only the page knows where its lines are.
    if (!g || g.length !== 1 || g[0].type !== "text" || g[0].rotation || g[0].paras.length < 2) return;
    const box = node.getBoundingClientRect(), n = g[0].paras.length;
    const list = [...node.querySelectorAll("div")].find((d) => d.children.length === n && [...d.children].every((c) => c.tagName === "DIV"));
    if (list) lines[i - 2] = [...list.children].map((c) => ((c.getBoundingClientRect().top - box.top) / box.height) * SLIDE_H);
  });
  const [full, base, ...drawn] = canvases;
  const cuts = groups.flatMap((g, i) => {
    const pad = 44; // room for shadows and for text that is a little taller than its box
    const turned = g.some((e) => e.rotation);
    const x = turned ? 0 : Math.min(...g.map((e) => e.x)) - pad, y = turned ? 0 : Math.min(...g.map((e) => e.y)) - pad;
    const w = turned ? SLIDE_W : Math.max(...g.map((e) => e.x + e.w)) + pad - x, h = turned ? SLIDE_H : Math.max(...g.map((e) => e.y + e.h)) + pad - y;
    const only = g[0], ys = lines[i];
    if (ys.length && only.type === "text") return only.paras.map((p, j) => ({ text: plainText([p]), cut: crop(drawn[i], k, x, j ? ys[j] : y, w, (ys[j + 1] ?? y + h) - (j ? ys[j] : y)) }));
    return [{ text: g.map(wordsOf).join(" "), cut: crop(drawn[i], k, x, y, w, h) }];
  }).filter((c) => c.cut);
  const times = timesFor(cuts.map((c) => c.text), cues, lead, length);
  const pieces = cuts.map((c, i) => ({ ...c.cut!, at: times[i] }));
  return { full, base, pieces, done: Math.max(...pieces.map((p) => p.at)) + REVEAL };
};

/** How long a slide without a voice stays: long enough to read it. */
export const readingTime = (say: string, slide: string) => Math.min(24, Math.max(3.5, weigh(say || slide) / (say ? 14.5 : 18) + 1.2));
