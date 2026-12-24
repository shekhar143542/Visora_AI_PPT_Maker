import { LONG_PAUSE, RATE, type Advice, type Coach, type Mark, type Pace, type Part, type Pause, type Recording, type Report, type SlideInfo, type SlideReport, type Sound } from "./types";

/** Everything here is counted, never guessed, so the same recording always gives the same result. */

const FRAME = RATE / 50; // 20 ms

/** Which moments contain a voice. Adapts to the microphone and the room. */
export const voicedFrames = (pcm: Int16Array): Uint8Array => {
  const n = Math.floor(pcm.length / FRAME), level = new Float32Array(n);
  for (let f = 0; f < n; f++) {
    let sum = 0;
    for (let i = f * FRAME; i < (f + 1) * FRAME; i++) sum += (pcm[i] / 32768) ** 2;
    level[f] = Math.sqrt(sum / FRAME);
  }
  const sorted = Float32Array.from(level).sort();
  const at = (q: number) => sorted[Math.min(n - 1, Math.floor(n * q))] ?? 0;
  const loud = at(0.95), voiced = new Uint8Array(n);
  if (loud < 0.003) return voiced; // nobody spoke
  const limit = Math.min(Math.max(at(0.1) * 2.5, loud * 0.05), loud * 0.2);
  for (let f = 0; f < n; f++) voiced[f] = level[f] > limit ? 1 : 0;
  // A click is not a voice, and the tiny gaps inside words are not pauses.
  const runs = (value: number, longest: number) => {
    for (let f = 0; f < n;) {
      let e = f;
      while (e < n && voiced[e] === voiced[f]) e++;
      if (voiced[f] === value && e - f < longest && (value === 1 || (f > 0 && e < n))) voiced.fill(1 - value, f, e);
      f = e;
    }
  };
  runs(1, 4);
  runs(0, 15);
  return voiced;
};

/** The stretches of sound that belong to each slide. A slide can be shown more than once. */
const stretches = (marks: Mark[], end: number) => marks.map((m, i) => ({ slide: m.slide, from: m.at, to: marks[i + 1]?.at ?? end })).filter((s) => s.to - s.from > FRAME);

export const measure = ({ pcm, marks }: Recording): Sound => {
  const voiced = voicedFrames(pcm), n = voiced.length;
  const first = voiced.indexOf(1), last = voiced.lastIndexOf(1);
  const parts = stretches(marks, pcm.length);
  const slideAt = (sample: number) => (parts.find((p) => sample >= p.from && sample < p.to) ?? parts[parts.length - 1])?.slide ?? 0;
  const pauses: Pause[] = [];
  const quiet = new Uint8Array(n); // silences that do not count as talking time
  for (let f = 0; f < n;) {
    let e = f;
    while (e < n && voiced[e] === voiced[f]) e++;
    const seconds = (e - f) / 50;
    if (!voiced[f]) {
      if (seconds >= 1 || f < first || f > last) quiet.fill(1, f, e);
      if (f > first && f < last && seconds >= LONG_PAUSE) pauses.push({ slide: slideAt(f * FRAME), at: f / 50, seconds });
    }
    f = e;
  }
  const slides = [...new Set(parts.map((p) => p.slide))].sort((a, b) => a - b).map((slide) => {
    const mine = parts.filter((p) => p.slide === slide);
    let v = 0, q = 0;
    mine.forEach((p) => { for (let f = Math.floor(p.from / FRAME); f < Math.min(n, Math.floor(p.to / FRAME)); f++) { v += voiced[f]; q += quiet[f]; } });
    const seconds = mine.reduce((s, p) => s + (p.to - p.from) / RATE, 0);
    return { slide, seconds, voiced: v / 50, talking: Math.max(0, seconds - q / 50), parts: mine.map((p): [number, number] => [p.from, p.to]) };
  });
  return { seconds: pcm.length / RATE, voiced: voiced.reduce((a, b) => a + b, 0) / 50, slides, pauses };
};

/** One slide's sound in pieces that are small enough to send, cut where it is quiet. */
export const piecesOf = (pcm: Int16Array, parts: [number, number][], longest = 100): Int16Array[] => {
  const out: Int16Array[] = [];
  parts.forEach(([from, to]) => {
    let at = from;
    while (to - at > longest * RATE) {
      let cut = at + longest * RATE, least = Infinity;
      for (let i = at + (longest - 12) * RATE; i < at + longest * RATE; i += FRAME) {
        let sum = 0;
        for (let k = i - FRAME * 4; k < i + FRAME * 4; k++) sum += Math.abs(pcm[k]);
        if (sum < least) { least = sum; cut = i; }
      }
      out.push(pcm.subarray(at, cut));
      at = cut;
    }
    if (to - at > RATE * 0.25) out.push(pcm.subarray(at, to));
  });
  return out;
};

export const toWav = (pcm: Int16Array): Blob => {
  const head = new DataView(new ArrayBuffer(44)), text = (at: number, s: string) => [...s].forEach((c, i) => head.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF"); head.setUint32(4, 36 + pcm.byteLength, true); text(8, "WAVEfmt "); head.setUint32(16, 16, true); head.setUint16(20, 1, true); head.setUint16(22, 1, true);
  head.setUint32(24, RATE, true); head.setUint32(28, RATE * 2, true); head.setUint16(32, 2, true); head.setUint16(34, 16, true); text(36, "data"); head.setUint32(40, pcm.byteLength, true);
  return new Blob([head, pcm as unknown as BlobPart], { type: "audio/wav" });
};

/* ------------------------------------------------------------------ words */

const plain = (t: string) => t.replace(/\[\[|\]\]/g, "");
export const wordsOf = (t: string, language = "en"): string[] => {
  const text = plain(t).toLowerCase();
  try { return [...new Intl.Segmenter(language, { granularity: "word" }).segment(text)].filter((s) => s.isWordLike).map((s) => s.segment); }
  catch { return text.match(/[\p{L}\p{N}'’]+/gu) ?? []; }
};

/** Sounds that are always fillers, however they were written down. */
const SOUNDS = /^(u+h*m+|u+h+|e+r+m*|a+h+|h+m+|m+h*m+|e+h+)$/i;
const tidy = (w: string) => { const s = w.toLowerCase().replace(/[^\p{L}\p{M}\s'’]/gu, "").trim(); return /^(u+h*m+|h+m+|m+h*m+|e+r+m+)$/.test(s) ? "um" : /^(u+h+|a+h+|e+h+|e+r+)$/.test(s) ? "uh" : s; };
/** Empty words that stand alone between a sentence start or comma and the next comma: "Actually, you use them". */
const EMPTY = /((?:^|[.!?,]|\]\])\s*)(actually|basically|literally|honestly|like|you know|i mean)(?=\s*,)/gi;
/** Marks the fillers the AI wrote down but forgot to mark. */
export const markSounds = (t: string) => t.replace(EMPTY, "$1[[$2]]").split(/(\[\[.*?\]\])/).map((p) => (p.startsWith("[[") ? p : p.replace(/[\p{L}]+/gu, (w) => (SOUNDS.test(w) ? `[[${w}]]` : w)))).join("");
const fillersIn = (t: string) => [...t.matchAll(/\[\[(.*?)\]\]/g)].map((m) => tidy(m[1])).filter(Boolean);

/** How much of what was said is word for word on the slide. Measured in runs of four words. */
export const readShare = (said: string, slide: string, language: string) => {
  const a = wordsOf(said.replace(/\[\[.*?\]\]/g, " "), language), b = wordsOf(slide, language);
  if (a.length < 12 || b.length < 8) return 0;
  const runs = new Set(b.slice(0, -3).map((_, i) => b.slice(i, i + 4).join(" ")));
  const hit = new Uint8Array(a.length);
  a.slice(0, -3).forEach((_, i) => { if (runs.has(a.slice(i, i + 4).join(" "))) hit.fill(1, i, i + 4); });
  return hit.reduce((x, y) => x + y, 0) / a.length;
};

/** Comfortable words a minute. Languages that build long words need fewer of them. */
const rangeOf = (language: string): [number, number] => (/^(te|ta|kn|ml|fi|tr|hu)/.test(language) ? [75, 130] : /^(ja|zh|th)/.test(language) ? [120, 220] : /^(en)/.test(language) ? [110, 160] : [105, 165]);

/* ------------------------------------------------------------------ the report */

const clamp = (n: number) => Math.round(Math.max(0, Math.min(100, n)));
export const clock = (s: number) => `${String(Math.floor(Math.round(s) / 60)).padStart(2, "0")}:${String(Math.round(s) % 60).padStart(2, "0")}`;
const times = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const VALUE = { full: 100, partly: 62, little: 28, skipped: 0 };

export const buildSlides = (sound: Sound, info: SlideInfo[], transcripts: Record<number, string>, language: string): SlideReport[] => sound.slides.map((s) => {
  const i = info[s.slide], transcript = markSounds(transcripts[s.slide] ?? ""), count = wordsOf(transcript, language).length;
  return { ...i, seconds: s.seconds, transcript, words: count, wpm: s.talking >= 4 && count >= 8 ? Math.round(count / (s.talking / 60)) : null, fillers: fillersIn(transcript).length, reading: readShare(transcript, `${i.title}\n${i.text}`, language) };
});

export const buildReport = (sound: Sound, slides: SlideReport[], coach: Coach, language: string, totalSlides: number, target?: number): Report => {
  const talking = sound.slides.reduce((n, s) => n + s.talking, 0), minutes = Math.max(0.25, talking / 60);
  const words = slides.reduce((n, s) => n + s.words, 0), range = rangeOf(language);
  const wpm = talking >= 6 && words >= 12 ? Math.round(words / (talking / 60)) : null;
  const pace: Pace | null = wpm === null ? null : wpm < range[0] ? "slow" : wpm > range[1] ? "fast" : "good";
  const counts = new Map<string, number>();
  slides.flatMap((s) => fillersIn(s.transcript)).forEach((w) => counts.set(w, (counts.get(w) ?? 0) + 1));
  const fillers = [...counts].map(([word, count]) => ({ word, count })).sort((a, b) => b.count - a.count);
  const fillerCount = fillers.reduce((n, f) => n + f.count, 0), perMinute = fillerCount / minutes;
  const judged = slides.map((s) => ({ ...s, coach: coach.slides.find((c) => c.n === s.n) }));
  const seen = judged.filter((s) => s.coach);
  const mean = (list: number[]) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0);
  const explained = mean(seen.map((s) => VALUE[s.coach!.explained])), clarity = mean(seen.filter((s) => s.words > 5).map((s) => s.coach!.clarity * 10));
  const reading = words ? judged.reduce((n, s) => n + s.reading * s.words, 0) / words : 0;
  const well = seen.filter((s) => s.coach!.explained === "full").length;
  const off = wpm === null ? 0 : Math.max(0, range[0] - wpm, wpm - range[1]);
  const ending = { strong: 0, fine: 5, weak: 25, missing: 45 }[coach.ending.verdict];
  const parts: Part[] = [
    { id: "explained", label: "Explaining the slides", weight: 30, score: clamp(explained), detail: `${well} of ${times(seen.length, "slide")} fully explained` },
    { id: "clarity", label: "Clarity", weight: 20, score: clamp(clarity), detail: "How easy you are to follow" },
    { id: "pace", label: "Speaking speed", weight: 15, score: wpm === null ? 50 : clamp(100 - off * 1.7), detail: wpm === null ? "Too little speech to measure" : `${wpm} words a minute` },
    { id: "fillers", label: "Few filler words", weight: 15, score: clamp(100 - Math.max(0, perMinute - 1) * 13), detail: `${perMinute.toFixed(1)} a minute` },
    { id: "pauses", label: "Flow without long pauses", weight: 10, score: clamp(100 - sound.pauses.length / Math.max(1, sound.seconds / 60) * 40), detail: sound.pauses.length ? times(sound.pauses.length, "long pause") : "No long pauses" },
    { id: "delivery", label: "Own words and ending", weight: 10, score: clamp(100 - reading * 70 - ending), detail: `${Math.round(reading * 100)}% read from the slides` },
  ];

  // What was measured gives its own advice; the AI only adds what needs understanding.
  const advice: Advice[] = [];
  const quick = judged.filter((s) => s.wpm !== null && s.wpm > range[1] + 15).sort((a, b) => b.wpm! - a.wpm!)[0];
  if (pace === "fast") advice.push({ title: "Slow down", how: `You spoke ${wpm} words a minute. Aim for ${range[0]} to ${range[1]}, and take a breath after every main point.${quick ? ` You were fastest on slide ${quick.n}.` : ""}` });
  else if (pace === "slow") advice.push({ title: "Speak a little faster", how: `You spoke ${wpm} words a minute. ${range[0]} to ${range[1]} keeps people listening.` });
  if (fillerCount >= 3 && perMinute > 1.5) advice.push({ title: `Drop “${fillers[0].word}”`, how: `You used ${times(fillerCount, "filler word")}, most often “${fillers[0].word}” (${fillers[0].count}). When you need a moment, stay silent instead.` });
  if (sound.pauses.length) { const p = [...sound.pauses].sort((a, b) => b.seconds - a.seconds)[0]; advice.push({ title: "Prepare your next sentence", how: `You stopped for ${Math.round(p.seconds)} seconds on slide ${slides.find((s) => s.n === p.slide + 1)?.n ?? p.slide + 1}. Practise the step from one point to the next there.`, slide: p.slide + 1 }); }
  const read = judged.filter((s) => s.reading > 0.45 && s.words >= 15);
  if (read.length) advice.push({ title: "Don’t read the slides aloud", how: `On ${read.length === 1 ? `slide ${read[0].n}` : `slides ${read.map((s) => s.n).join(", ")}`} you mostly said what people can already read. Explain it in your own words, or give an example.` });
  if (target && Math.abs(sound.seconds - target) > Math.max(20, target * 0.1)) advice.push({ title: sound.seconds > target ? "Shorten your talk" : "Use more of your time", how: `You took ${clock(sound.seconds)} for a ${clock(target)} slot.${sound.seconds > target ? ` You spent the longest on slide ${[...slides].sort((a, b) => b.seconds - a.seconds)[0].n}.` : ""}` });
  return {
    score: clamp(parts.reduce((n, p) => n + p.score * p.weight, 0) / 100), parts, seconds: sound.seconds, target, words, wpm, pace, range, fillers, fillerCount, pauses: sound.pauses,
    slides: judged, totalSlides, coach, advice: [...coach.advice, ...advice],
  };
};
