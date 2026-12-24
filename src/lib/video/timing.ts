import { VOICE_RATE, type Clip, type Cue } from "./types";

/** Exact cutting of speech: where one slide ends, and when every subtitle is spoken. */
export interface Pause { start: number; end: number }
const STEP = VOICE_RATE / 100;

export const pausesOf = (pcm: Int16Array, least = 0.12): Pause[] => {
  const n = Math.floor(pcm.length / STEP);
  const loud = new Float32Array(n);
  for (let i = 0; i < n; i++) { let e = 0; for (let j = 0; j < STEP; j++) e += pcm[i * STEP + j] ** 2; loud[i] = Math.sqrt(e / STEP); }
  const usual = [...loud].sort((a, b) => a - b)[Math.floor(n * 0.9)] ?? 0;
  const quiet = Math.min(420, Math.max(80, usual * 0.055));
  const out: Pause[] = [];
  let from = -1;
  for (let i = 0; i <= n; i++) {
    const q = i < n && loud[i] < quiet;
    if (q && from < 0) from = i;
    if (!q && from >= 0) { if (i - from >= least * 100) out.push({ start: from / 100, end: i / 100 }); from = -1; }
  }
  return out;
};

/** How long a text takes to say, compared with others. Digits are read as whole words. */
export const weigh = (text: string) => [...text].reduce((n, c) => n + (/\d/.test(c) ? 3.8 : /[\p{L}\p{M}]/u.test(c) ? 1 : /[%$€£₹&]/.test(c) ? 6 : 0.35), 0);

/** Expected ends of all texts but the last, in seconds, leaving the pauses out of the count. */
const expected = (texts: string[], from: number, to: number, pauses: Pause[]) => {
  const inside = pauses.filter((p) => p.end > from && p.start < to);
  const voiced = to - from - inside.reduce((n, p) => n + Math.min(p.end, to) - Math.max(p.start, from), 0);
  const all = texts.reduce((n, t) => n + weigh(t), 0) || 1;
  let sum = 0;
  return texts.slice(0, -1).map((t) => {
    sum += weigh(t);
    let left = (sum / all) * voiced, at = from;
    for (const p of inside) {
      const talk = Math.max(0, p.start - at);
      if (left <= talk + 0.02) break;
      left -= talk; at = Math.max(at, p.end);
    }
    return at + left;
  });
};

/** Picks a pause for every expected time, in order: near to it, and long. `must` leaves none without a pause. */
const settle = (times: number[], pauses: Pause[], spread: number, bonus: number, must: boolean): (Pause | null)[] => {
  const n = times.length, m = pauses.length;
  const free = !must || m < n;
  // cost[k]: the cheapest choice so far when pause k was the last one used. 0 stands for none.
  let cost = new Array<number>(m + 1).fill(Infinity);
  cost[0] = 0;
  const came: number[][] = [];
  for (let i = 0; i < n; i++) {
    const next = new Array<number>(m + 1).fill(Infinity), from = new Array<number>(m + 1).fill(0);
    let low = Infinity, lowAt = 0;
    for (let k = 0; k <= m; k++) {
      if (k > 0) {
        const p = pauses[k - 1], off = ((p.start + p.end) / 2 - times[i]) / spread;
        const c = low + off * off - bonus * Math.min(1.6, p.end - p.start);
        if (c < next[k]) { next[k] = c; from[k] = lowAt; }
      }
      // No pause here: the last one used stays the same.
      if (free && cost[k] < next[k] && (k === 0 || pauses[k - 1].end < times[i])) { next[k] = cost[k]; from[k] = k; }
      if (cost[k] < low) { low = cost[k]; lowAt = k; }
    }
    cost = next;
    came.push(from);
  }
  const out: (Pause | null)[] = new Array(n).fill(null);
  let k = cost.indexOf(Math.min(...cost));
  for (let i = n - 1; i >= 0; i--) {
    const before = came[i][k];
    if (before !== k) out[i] = pauses[k - 1];
    k = before;
  }
  return out;
};

const sentencesOf = (text: string) => [...new Intl.Segmenter(undefined, { granularity: "sentence" }).segment(text)].map((s) => s.segment.trim()).filter(Boolean);
/** A long sentence in parts, cut at a comma or a space. */
const partsOf = (s: string): string[] => {
  const latin = /^[\u0000-\u024f\u1e00-\u206f\s]*$/.test(s), max = /[\u3040-\u30ff\u4e00-\u9fff]/.test(s) ? 34 : latin ? 84 : 62;
  if (s.length <= max) return [s];
  let cut = -1, cost = Infinity;
  for (let i = 8; i < s.length - 8; i++) {
    const space = s[i] === " ", comma = /[,;:–、，।]/.test(s[i - 1]);
    // A comma inside a number is no place to stop.
    if (!space && !(comma && !/\d/.test(s[i]))) continue;
    const c = Math.abs(i / s.length - 0.5) - (comma ? 0.18 : 0);
    if (c < cost) { cost = c; cut = i; }
  }
  if (cut < 0) cut = Math.floor(s.length / 2);
  return [...partsOf(s.slice(0, cut).trim()), ...partsOf(s.slice(cut).trim())];
};
export const phrases = (text: string): string[] => sentencesOf(text).flatMap(partsOf);

/** Start and end of consecutive texts inside a stretch of speech. */
const lay = (texts: string[], from: number, to: number, pauses: Pause[], spread: number, bonus: number, must: boolean) => {
  const times = expected(texts, from, to, pauses);
  const at = settle(times, pauses.filter((p) => p.start > from + 0.1 && p.end < to - 0.1), spread, bonus, must);
  let start = from;
  return texts.map((_, i) => {
    const last = i === texts.length - 1, p = at[i], end = last ? to : Math.max(start + 0.2, p ? p.start : times[i]), span = { start, end };
    if (!last) start = p ? p.end : end;
    return span;
  });
};

/** Subtitles for a stretch of speech. A sentence always ends in a pause. Inside a sentence there may be none. */
const cuesFor = (text: string, from: number, to: number, pauses: Pause[]): Cue[] => {
  const sentences = sentencesOf(text);
  return lay(sentences, from, to, pauses, 0.9 + (to - from) * 0.05, 5, true).flatMap((s, i) => {
    const parts = partsOf(sentences[i]);
    return lay(parts, s.start, s.end, pauses, 0.7, 2.5, false).map((p, j) => ({ start: p.start - from, end: p.end - from, text: parts[j] }));
  });
};

/** Cuts one recording of several slides into a clip for each. */
export const cutSpeech = (pcm: Int16Array, texts: string[]): Clip[] => {
  const total = pcm.length / VOICE_RATE, pauses = pausesOf(pcm);
  const first = pauses[0]?.start <= 0.05 ? pauses[0].end : 0, tail = pauses[pauses.length - 1], last = tail && tail.end >= total - 0.05 ? tail.start : total;
  const inner = pauses.filter((p) => p.start > first && p.end < last);
  const times = expected(texts, first, last, inner);
  const at = settle(times, inner.filter((p) => p.end - p.start > 0.3), 2 + total * 0.05, 5, true);
  let from = first;
  return texts.map((t, i) => {
    const p = at[i], to = i === texts.length - 1 ? last : p ? p.start : times[i];
    const a = Math.max(0, from - 0.05), b = Math.min(total, to + 0.12);
    const cues = cuesFor(t, from, to, inner).map((c) => ({ ...c, start: c.start + from - a, end: c.end + from - a }));
    from = i === texts.length - 1 ? last : p ? p.end : times[i];
    return { pcm: pcm.slice(Math.round(a * VOICE_RATE), Math.round(b * VOICE_RATE)), cues };
  });
};
