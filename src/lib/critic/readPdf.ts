import { v4 as uuid } from "uuid";
import { SLIDE_H, SLIDE_W, type DeckSlide } from "@/lib/deck/types";
import { contrast } from "@/lib/deck/palette";
import { MAX_SLIDES, type Look, type ReadDeck, type Source, type SourceImage, type SourceText, type Spot } from "./types";

/**
 * Reads a PDF in the browser. The page itself stays a faithful picture, for looking at and for judging.
 * Its words and its pictures are taken out separately, so that a clean slide can be made from them.
 */

interface Piece { text: string; x: number; y: number; w: number; size: number; turn: number }
type Matrix = [number, number, number, number, number, number];

/** A drawing surface that leaves the words out, so that a picture can be cut out without text lying over it. */
const wordless = (ctx: CanvasRenderingContext2D) => { ctx.fillText = () => {}; ctx.strokeText = () => {}; return ctx; };
const surface = (w: number, h: number) => {
  const canvas = Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.ceil(w)), height: Math.max(1, Math.ceil(h)) });
  return { canvas, context: canvas.getContext("2d", { willReadFrequently: true })! };
};
class WordlessFactory {
  create(w: number, h: number) { const s = surface(w, h); wordless(s.context); return s; }
  reset(c: { canvas: HTMLCanvasElement }, w: number, h: number) { c.canvas.width = Math.ceil(w); c.canvas.height = Math.ceil(h); }
  destroy(c: { canvas: HTMLCanvasElement | null; context: unknown }) { c.canvas = null; c.context = null; }
}

const LIST_MARK = /^\s*(?:[•▪●○◦‣■□➢➤✓✔\u00b7\uf0b7\uf0a7]|\d{1,2}[.)](?!\d))\s*/;

/** Pieces of text become lines, and lines that belong together become blocks. */
const toBlocks = (pieces: Piece[]): SourceText[] => {
  const lines: Piece[] = [];
  [...pieces].sort((a, b) => a.y - b.y || a.x - b.x).forEach((p) => {
    const line = lines.find((l) => !l.turn && !p.turn && Math.abs(l.y - p.y) < Math.max(l.size, p.size) * 0.35 && p.x - (l.x + l.w) < Math.max(l.size, p.size) * 1.1 && p.x >= l.x - 1 && Math.min(l.size, p.size) / Math.max(l.size, p.size) > 0.6);
    if (!line) { lines.push({ ...p }); return; }
    const gap = p.x - (line.x + line.w);
    line.text += (gap > p.size * 0.14 && !/\s$/.test(line.text) && !/^\s/.test(p.text) ? " " : "") + p.text;
    line.w = Math.max(line.w, p.x + p.w - line.x);
    line.size = Math.max(line.size, p.size);
  });
  const blocks: Piece[][] = [];
  lines.filter((l) => l.text.trim()).forEach((l) => {
    const middle = (p: Piece) => p.x + p.w / 2;
    const home = blocks.find((b) => {
      const last = b[b.length - 1];
      if (last.turn || l.turn || Math.abs(last.size - l.size) > last.size * 0.08) return false;
      const step = l.y - last.y;
      if (step <= last.size * 0.5 || step > last.size * 2.05) return false;
      return Math.abs(l.x - b[0].x) < l.size * 1.7 || Math.abs(middle(l) - middle(last)) < l.size * 0.6;
    });
    if (home) home.push(l); else blocks.push([l]);
  });
  return blocks.map((b, i): SourceText => {
    const size = b[0].size, x = Math.min(...b.map((l) => l.x)), right = Math.max(...b.map((l) => l.x + l.w));
    const out: string[] = [];
    b.forEach((l) => { if (!out.length || LIST_MARK.test(l.text) || /[.:!?]\s*$/.test(out[out.length - 1])) out.push(l.text.trim()); else out[out.length - 1] += ` ${l.text.trim()}`; });
    return { id: `t${i + 1}`, text: out.join("\n"), size: Math.round(size), x: Math.round(x), y: Math.round(b[0].y - size * 0.85), w: Math.round(right - x), h: Math.round(b[b.length - 1].y - b[0].y + size * 1.15) };
  });
};

const times = (a: Matrix, b: Matrix): Matrix => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
const cover = (m: Matrix, x0: number, y0: number, x1: number, y1: number) => {
  const p = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]);
  const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
  return { l: Math.min(...xs), t: Math.min(...ys), r: Math.max(...xs), b: Math.max(...ys) };
};
type Box = ReturnType<typeof cover>;
const meet = (a: Box, b: Box): Box => ({ l: Math.max(a.l, b.l), t: Math.max(a.t, b.t), r: Math.min(a.r, b.r), b: Math.min(a.b, b.b) });

/** Where the pictures are, as they show after cropping. Follows the drawing steps of the page. */
const placesOf = (ops: { fnArray: number[]; argsArray: unknown[] }, OPS: Record<string, number>, base: Matrix): Spot[] => {
  const page: Box = { l: 0, t: 0, r: SLIDE_W, b: SLIDE_H };
  let now = { m: base, clip: page };
  const stack: (typeof now)[] = [];
  let clipping = false;
  const out: Spot[] = [];
  ops.fnArray.forEach((fn, i) => {
    const args = ops.argsArray[i] as unknown[] | null;
    if (fn === OPS.save) stack.push(now);
    else if (fn === OPS.restore) now = stack.pop() ?? now;
    else if (fn === OPS.transform) now = { ...now, m: times(now.m, args as unknown as Matrix) };
    else if (fn === OPS.paintFormXObjectBegin) {
      stack.push(now);
      const [m, box] = args as [Matrix | null, number[] | null];
      const next = m ? times(now.m, [...m] as Matrix) : now.m;
      now = { m: next, clip: box ? meet(now.clip, cover(next, box[0], box[1], box[2], box[3])) : now.clip };
    } else if (fn === OPS.paintFormXObjectEnd) now = stack.pop() ?? now;
    else if (fn === OPS.clip || fn === OPS.eoClip) clipping = true;
    else if (fn === OPS.constructPath && clipping) {
      clipping = false;
      const mm = args?.[2] as ArrayLike<number> | null;
      if (mm && mm.length === 4 && Number.isFinite(mm[0])) now = { ...now, clip: meet(now.clip, cover(now.m, mm[0], mm[1], mm[2], mm[3])) };
    } else if (fn === OPS.paintImageXObject || fn === OPS.paintInlineImageXObject) {
      const b = meet(now.clip, cover(now.m, 0, 0, 1, 1));
      const [w, h] = [b.r - b.l, b.b - b.t];
      // Specks and page-wide backgrounds are never content.
      if (w > 70 && h > 50 && w * h < SLIDE_W * SLIDE_H * 0.72) out.push({ x: Math.round(b.l), y: Math.round(b.t), w: Math.round(w), h: Math.round(h) });
    }
  });
  // The same place twice is a picture and its shadow or mask.
  return out.filter((a, i) => !out.slice(i + 1).some((b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.w - b.w) + Math.abs(a.h - b.h) < 24)).slice(0, 12);
};

const toBlob = (c: HTMLCanvasElement, type: string, q?: number) => new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("A page could not be read."))), type, q));

/** The most common colour, and the most common strong colour. */
const coloursOf = (canvas: HTMLCanvasElement, into: Map<string, number>) => {
  const { canvas: small, context } = surface(96, 54);
  context.drawImage(canvas, 0, 0, small.width, small.height);
  const d = context.getImageData(0, 0, small.width, small.height).data;
  for (let i = 0; i < d.length; i += 4) { const k = [d[i], d[i + 1], d[i + 2]].map((v) => Math.min(255, Math.round(v / 24) * 24).toString(16).padStart(2, "0")).join(""); into.set(k, (into.get(k) ?? 0) + 1); }
};

const VIEW = 1.2; // 1536 x 864: enough to read small print
const CUT = 2.4;

export const readPdf = async (file: File, progress?: (done: number, total: number) => void): Promise<ReadDeck> => {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
  const open = async (data: ArrayBuffer, more = {}) => {
    const task = pdfjs.getDocument({ data: new Uint8Array(data), isEvalSupported: false, ...more });
    const pdf = await task.promise.catch((e: { name?: string }) => { throw new Error(e?.name === "PasswordException" ? "This PDF has a password. Remove it, then try again." : "This file is not a readable PDF."); });
    return { task, pdf };
  };
  const bytes = await file.arrayBuffer();
  const whole = await open(bytes.slice(0));
  // A second copy draws without words. Both must not share a drawing surface.
  const bare = await open(bytes.slice(0), { CanvasFactory: WordlessFactory as never });
  try {
    const { pdf } = whole;
    if (pdf.numPages > MAX_SLIDES) throw new Error(`This PDF has ${pdf.numPages} pages. The Critic reads up to ${MAX_SLIDES}.`);
    const slides: DeckSlide[] = [];
    const sources: Record<string, Source> = {};
    const colours = new Map<string, number>();
    for (let n = 1; n <= pdf.numPages; n++) {
      const [page, plain] = await Promise.all([pdf.getPage(n), bare.pdf.getPage(n)]);
      const size = page.getViewport({ scale: 1 });
      const k = Math.min(SLIDE_W / size.width, SLIDE_H / size.height);
      const [dx, dy] = [(SLIDE_W - size.width * k) / 2, (SLIDE_H - size.height * k) / 2];
      const at = (z: number) => page.getViewport({ scale: k * z, offsetX: dx * z, offsetY: dy * z });
      const draw = async (p: typeof page, z: number, words: boolean) => {
        const s = surface(SLIDE_W * z, SLIDE_H * z);
        if (!words) wordless(s.context);
        s.context.fillStyle = "#ffffff";
        s.context.fillRect(0, 0, s.canvas.width, s.canvas.height);
        await p.render({ canvas: null, canvasContext: s.context, viewport: at(z) } as never).promise;
        return s.canvas;
      };
      const view = await draw(page, VIEW, true);
      coloursOf(view, colours);
      const base = at(1).transform as Matrix;
      const pieces: Piece[] = (await page.getTextContent()).items.flatMap((it) => {
        if (!("str" in it) || !it.str.trim()) return [];
        const m = pdfjs.Util.transform(base, it.transform) as number[];
        return [{ text: it.str, x: m[4], y: m[5], w: it.width * k, size: Math.hypot(m[2], m[3]), turn: Math.round((Math.atan2(m[1], m[0]) * 180) / Math.PI) }];
      });
      const places = placesOf(await page.getOperatorList() as never, pdfjs.OPS as never, base);
      const images: SourceImage[] = [];
      if (places.length) {
        const sheet = await draw(plain, CUT, false);
        for (const [i, p] of places.entries()) {
          const cut = surface(p.w * CUT, p.h * CUT);
          cut.context.drawImage(sheet, p.x * CUT, p.y * CUT, p.w * CUT, p.h * CUT, 0, 0, cut.canvas.width, cut.canvas.height);
          images.push({ ...p, id: `img${i + 1}`, src: URL.createObjectURL(await toBlob(cut.canvas, "image/jpeg", 0.92)) });
        }
      }
      const texts = toBlocks(pieces);
      const biggest = [...texts].filter((t) => t.y < SLIDE_H * 0.6).sort((a, b) => b.size - a.size)[0];
      const id = uuid();
      sources[id] = { texts, images };
      slides.push({
        id, slideName: biggest?.text.replace(/\s+/g, " ").slice(0, 120) || `Page ${n}`, slideOrder: n - 1, type: "blank",
        content: { id: uuid(), type: "blank", name: "blank", content: "" }, elements: [], background: { image: URL.createObjectURL(await toBlob(view, "image/jpeg", 0.88)) },
      } as DeckSlide);
      page.cleanup();
      plain.cleanup();
      progress?.(n, pdf.numPages);
    }
    const ranked = [...colours].sort((a, b) => b[1] - a[1]).map(([c]) => `#${c}`);
    const strength = (c: string) => { const v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); return Math.max(...v) - Math.min(...v); };
    const bg = ranked[0] ?? "#ffffff";
    const text = contrast("#111827", bg) > 4.5 ? "#111827" : "#ffffff";
    const look: Look = { bg, text, accent: ranked.find((c) => strength(c) > 90 && contrast(c, bg) > 1.7) ?? "#2f5bea", heading: "'Inter', sans-serif", body: "'Inter', sans-serif" };
    return { title: file.name.replace(/\.[^.]+$/, ""), slides, look, unread: 0, sources };
  } finally {
    await Promise.all([whole.task.destroy(), bare.task.destroy()]);
  }
};
