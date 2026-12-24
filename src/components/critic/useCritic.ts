"use client";

import { useCallback, useRef, useState } from "react";
import { deckForCritic, saveReviewed } from "@/actions/critic";
import { deckScore } from "@/lib/critic/measure";
import { canRedesign, closestThemes, dataOf, isLeftover, needsRedesign, ownNotes, redesignSlide, rewordSlide, sourceOf, type AskFix, type Fixed, type Fixes, type Subject } from "@/lib/critic/repair";
import type { Report, ReportSlide } from "@/lib/critic/report";
import { MAX_SLIDES, type Finding, type FlowResult, type PictureNote, type SlideReview } from "@/lib/critic/types";
import { toDeck } from "@/lib/deck/legacy";
import { featuredThemes, themeByName } from "@/lib/deck/themes";
import type { DeckSlide } from "@/lib/deck/types";
import type { Theme } from "@/lib/types";
import { uploadImage } from "@/lib/deck/upload";

export type Stage = "start" | "working" | "report" | "fixing" | "fixed" | "saving";
export interface Progress { label: string; done: number; total: number }
/** A slide after Fix All. `use` is false when the author prefers their own version. */
export type Outcome = Fixed & { findings: Finding[]; use: boolean };

const pool = async <T,>(items: T[], width: number, job: (item: T, i: number) => Promise<void>) => {
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(width, items.length) }, async () => { while (next < items.length) { const i = next++; await job(items[i], i); } }));
};

type Answer<T> = { data?: T; message?: string; status: number };
/** A busy server or a short break in the connection is worth another try. */
const post = async <T,>(url: string, body: unknown, signal: AbortSignal): Promise<Answer<T>> => {
  let res = await send<T>(url, body, signal);
  for (let wait = 800; wait <= 3200 && (res.status === 503 || res.status === 0); wait *= 2) {
    await new Promise((r) => setTimeout(r, wait + Math.random() * 600));
    signal.throwIfAborted();
    res = await send<T>(url, body, signal);
  }
  return res;
};
const send = async <T,>(url: string, body: unknown, signal: AbortSignal): Promise<Answer<T>> => {
  try {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal });
    const data = await res.json().catch(() => null);
    return res.ok && data ? { data: data as T, status: res.status } : { message: data?.message ?? "The AI could not finish. Please try again.", status: res.status };
  } catch (e) {
    if (signal.aborted) throw e;
    return { message: "The connection was lost. Please try again.", status: 0 };
  }
};

const dataUrl = (b: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = no; r.readAsDataURL(b); });

/** What the audience sees. A PDF page already is a picture; other slides are drawn first. */
const shotOf = async (slide: DeckSlide, theme: Theme): Promise<string | undefined> => {
  try {
    const page = !slide.elements.length && slide.background?.image?.startsWith("blob:") ? slide.background.image : null;
    if (page) return await dataUrl(await (await fetch(page)).blob());
    return await (await import("@/lib/deck/export")).slideShot(slide, theme);
  } catch (e) { console.error("A slide could not be drawn", e); }
};

/** All slides on one sheet, to see whether they look like one presentation. */
const sheetOf = async (shots: (string | undefined)[]): Promise<string | undefined> => {
  const cols = 4, w = 380, h = 214, gap = 10;
  const canvas = Object.assign(document.createElement("canvas"), { width: cols * (w + gap) + gap, height: Math.ceil(shots.length / cols) * (h + gap) + gap });
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#888888";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await Promise.all(shots.map(async (s, i) => {
    if (!s) return;
    const img = new Image();
    img.src = s;
    await img.decode().catch(() => {});
    if (img.naturalWidth) ctx.drawImage(img, gap + (i % cols) * (w + gap), gap + Math.floor(i / cols) * (h + gap), w, h);
  }));
  return canvas.toDataURL("image/jpeg", 0.8);
};

interface Judged { found: Finding[]; pictures: Record<string, PictureNote[]>; shots: Record<string, string | undefined>; missed: string[]; message: string }

export const useCritic = () => {
  const [stage, setStage] = useState<Stage>("start");
  const [subject, setSubject] = useState<Subject | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState("");
  /** Things the author should know, such as slides the AI could not look at. */
  const [warnings, setWarnings] = useState<string[]>([]);
  const [findings, setFindings] = useState<Finding[]>([]);
  const [outcomes, setOutcomes] = useState<Record<string, Outcome>>({});
  const [order, setOrder] = useState<string[] | null>(null);
  const [useOrder, setUseOrder] = useState(true);
  const [flowAfter, setFlowAfter] = useState<Finding[]>([]);
  /** Looks to choose from when the whole presentation was designed anew. */
  const [themes, setThemes] = useState<Theme[]>([]);
  const [theme, setTheme] = useState<Theme | null>(null);
  const stop = useRef(new AbortController());
  const memory = useRef<{ order: string[] | null; judged: Judged | null }>({ order: null, judged: null });

  const reset = useCallback(() => {
    stop.current.abort();
    subject?.slides.forEach((s) => [s.background?.image, ...s.elements.map((e) => (e.type === "image" ? e.src : ""))].forEach((u) => { if (u?.startsWith("blob:")) URL.revokeObjectURL(u); }));
    Object.values(subject?.sources ?? {}).forEach((s) => s.images.forEach((i) => URL.revokeObjectURL(i.src)));
    setStage("start"); setSubject(null); setProgress(null); setError(""); setWarnings([]); setFindings([]); setOutcomes({}); setOrder(null); setFlowAfter([]); setUseOrder(true); setThemes([]); setTheme(null);
    memory.current = { order: null, judged: null };
  }, [subject]);

  /** What the AI thinks of these slides, one by one. Slides it could not judge are returned, never passed as fine. */
  const judge = async (slides: DeckSlide[], numbers: Map<string, number>, s: Subject, signal: AbortSignal, tick: () => void): Promise<Judged> => {
    const out: Judged = { found: [], pictures: {}, shots: {}, missed: [], message: "" };
    // Drawing is work for the page itself, so slides are drawn one after another while others are being judged.
    let drawing = Promise.resolve();
    await pool(slides, 6, async (slide) => {
      const shot = await (drawing = drawing.then(async () => { signal.throwIfAborted(); out.shots[slide.id] = await shotOf(slide, s.theme); })).then(() => out.shots[slide.id]);
      const source = sourceOf(slide, s);
      const body = { deck: s.title, slide: { id: slide.id, n: numbers.get(slide.id), total: numbers.size, texts: source.texts, images: source.images.map(({ src: _src, ...i }) => i), data: dataOf(slide), notes: ownNotes(slide.notes), shot } };
      const send = () => post<SlideReview>("/api/critic/review", body, signal);
      let res = await send();
      if (!res.data && ![401, 403].includes(res.status)) res = await send();
      if (res.data) { out.found.push(...res.data.findings); out.pictures[slide.id] = res.data.pictures; } else { out.missed.push(slide.id); out.message = res.message ?? ""; }
      tick();
    });
    return out;
  };
  const judgeFlow = async (slides: DeckSlide[], s: Subject, signal: AbortSignal, shots: Record<string, string | undefined>): Promise<FlowResult | null> => {
    if (slides.length < 3) return { findings: [] };
    const short = slides.map((x, i) => ({ id: x.id, n: i + 1, text: [sourceOf(x, s).texts.map((t) => t.text).join(" / "), dataOf(x)].join(" ").replace(/\s+/g, " ").trim().slice(0, 300) || "(picture only)" }));
    const sheet = await sheetOf(slides.map((x) => shots[x.id]));
    return (await post<FlowResult>("/api/critic/review", { kind: "flow", deck: s.title, slides: short, sheet }, signal)).data ?? null;
  };

  const review = async (open: (signal: AbortSignal) => Promise<Subject>) => {
    stop.current.abort();
    const ctl = (stop.current = new AbortController());
    const { signal } = ctl;
    setError(""); setStage("working");
    try {
      const s = await open(signal);
      signal.throwIfAborted();
      if (!s.slides.length) throw new Error("This presentation has no slides yet.");
      setSubject(s);
      const total = s.slides.length + 1;
      let done = 0;
      const show = () => { if (!signal.aborted) setProgress({ label: done < s.slides.length ? "Looking at every slide" : "Checking the presentation as a whole", done, total }); };
      show();
      const numbers = new Map(s.slides.map((x, i) => [x.id, i + 1]));
      const judged = await judge(s.slides, numbers, s, signal, () => { done++; show(); });
      signal.throwIfAborted();
      const { missed } = judged;
      if (missed.length === s.slides.length) throw new Error(judged.message || "The AI could not finish. Please try again.");
      const flow = await judgeFlow(s.slides, s, signal, judged.shots);
      signal.throwIfAborted();
      memory.current = { order: flow?.order ?? null, judged };
      setFindings([...judged.found, ...(flow?.findings ?? [])]);
      setWarnings((w) => [...w, ...(missed.length ? [`The AI could not look at ${missed.length === 1 ? "slide" : "slides"} ${missed.map((id) => numbers.get(id)).join(", ")}, so ${missed.length === 1 ? "it was" : "they were"} not reviewed.`] : []), ...(flow ? [] : ["The order of the slides could not be checked."])]);
      setStage("report");
    } catch (e) {
      if (signal.aborted) return;
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
      setSubject(null); setStage("start");
    } finally {
      if (!signal.aborted) setProgress(null);
    }
  };

  const openFile = (file: File) => review(async () => {
    setWarnings([]);
    setProgress({ label: "Reading your file", done: 0, total: 1 });
    const ext = file.name.split(".").pop()?.toLowerCase();
    if (ext === "ppt") throw new Error("This is the old PowerPoint format. Open it in PowerPoint, save it as .pptx, then try again.");
    if (ext !== "pptx" && ext !== "pdf") throw new Error("Please choose a PowerPoint (.pptx) or PDF file.");
    if (file.size > 100 * 1024 * 1024) throw new Error("This file is larger than 100 MB.");
    const deck = ext === "pptx" ? await (await import("@/lib/critic/readPptx")).readPptx(file) : await (await import("@/lib/critic/readPdf")).readPdf(file, (done, total) => setProgress({ label: "Reading your file", done, total }));
    if (deck.unread) setWarnings([`${deck.unread} ${deck.unread === 1 ? "picture or chart uses" : "pictures or charts use"} a format that cannot be shown here, so ${deck.unread === 1 ? "it is" : "they are"} missing from this copy.`]);
    return { title: deck.title, slides: deck.slides, sources: deck.sources, look: deck.look, kind: ext, theme: closestThemes(deck.look, featuredThemes)[0] };
  });
  const openOwn = (id: string) => review(async () => {
    setWarnings([]);
    setProgress({ label: "Opening your presentation", done: 0, total: 1 });
    const p = await deckForCritic(id);
    if (p.error) throw new Error(p.error);
    const slides = toDeck(p.slides);
    if (slides.length > MAX_SLIDES) throw new Error(`This presentation has ${slides.length} slides. The Critic reads up to ${MAX_SLIDES}.`);
    return { title: p.title!, slides, kind: "own", theme: themeByName(p.themeName) };
  });

  const fixAll = async () => {
    const { judged } = memory.current;
    if (!subject || !judged) return;
    const s = subject, ctl = (stop.current = new AbortController()), { signal } = ctl;
    const mine = (id: string) => findings.filter((f) => f.slide === id);
    const design = s.slides.filter((x) => needsRedesign(mine(x.id)) && canRedesign(x));
    const clash = findings.some((f) => !f.slide && f.check === "colours");
    // A page of a PDF is one flat picture, and new slides between old ones would clash. Then everything gets the same new look.
    const whole = s.kind === "pdf" || (s.kind === "pptx" && (clash || design.length > s.slides.length / 2));
    const work = whole ? s.slides.filter((x) => canRedesign(x) && !judged.missed.includes(x.id)) : s.slides.filter((x) => mine(x.id).some((f) => f.fix === "auto"));
    setStage("fixing"); setError("");
    let done = 0;
    const show = (label: string, total: number) => { if (!signal.aborted) setProgress({ label, done, total }); };
    show("Improving your slides", work.length);
    try {
      const ask: AskFix = async (r) => { const res = await post<Fixes>("/api/critic/fix", r, signal); return res.data ?? { refused: res.message }; };
      const results: Record<string, Fixed> = {};
      const outline = s.slides.map((x) => x.slideName);
      await pool(work, 6, async (slide) => {
        const c = {
          subject: s, ask, shot: judged.shots[slide.id], pictures: judged.pictures[slide.id] ?? [], n: s.slides.indexOf(slide) + 1, outline, keepLook: s.kind === "pptx" && !whole,
          leftovers: new Set(sourceOf(slide, s).texts.filter((t, _i, all) => isLeftover(t, all)).map((t) => t.id)),
        };
        const f = mine(slide.id);
        results[slide.id] = await (whole || (needsRedesign(f) && canRedesign(slide)) ? redesignSlide(slide, f, c) : rewordSlide(slide, f, c))
          .catch((e): Fixed => { if (signal.aborted) throw e; console.error("Fixing a slide failed", e); return { slides: [slide], did: [], problem: "This slide could not be improved, so it was left as it is." }; });
        done++;
        show("Improving your slides", work.length);
      });
      signal.throwIfAborted();
      const all = Object.values(results);
      if (all.length && !all.some((r) => r.did.length)) throw new Error(all.find((r) => r.problem)?.problem ?? "Nothing could be improved this time. Please try again.");

      // Look again with the same eyes, so the new score is earned and not assumed.
      const lineUp = (ids: string[]) => ids.flatMap((id) => results[id]?.slides ?? s.slides.filter((x) => x.id === id));
      const moved = memory.current.order;
      const after = lineUp(moved ?? s.slides.map((x) => x.id));
      const numbers = new Map(after.map((x, i) => [x.id, i + 1]));
      const isNew = (x: DeckSlide) => Object.values(results).some((r) => r.did.length && r.slides.includes(x));
      const fresh = after.filter(isNew);
      // New slides carry their own words and pictures, no longer those of the page they came from.
      const now: Subject = { ...s, slides: after, sources: Object.fromEntries(Object.entries(s.sources ?? {}).filter(([id]) => !fresh.some((x) => x.id === id))) };
      done = 0;
      const total = fresh.length + 1;
      const tick = () => { done++; show("Checking the result", total); };
      show("Checking the result", total);
      const second = await judge(fresh, numbers, now, signal, tick);

      // Small slips that the second look finds are corrected right away.
      await pool(fresh.filter((x) => second.found.some((f) => f.slide === x.id && f.fix === "auto" && f.check === "language")), 6, async (x) => {
        const f = second.found.filter((y) => y.slide === x.id && y.fix === "auto" && y.check === "language");
        const r = await rewordSlide(x, f, { subject: now, ask, shot: second.shots[x.id] }).catch(() => null);
        if (!r?.did.length) return;
        const owner = Object.values(results).find((o) => o.slides.includes(x))!;
        owner.slides = owner.slides.map((y) => (y === x ? r.slides[0] : y));
        second.found = second.found.filter((y) => !f.includes(y));
      });
      signal.throwIfAborted();
      const flow = await judgeFlow(lineUp(moved ?? s.slides.map((x) => x.id)), now, signal, { ...judged.shots, ...second.shots });
      signal.throwIfAborted();
      const out: Record<string, Outcome> = {};
      for (const [id, r] of Object.entries(results)) {
        const ids = r.slides.map((x) => x.id);
        // Without a second look, the open problems stay open.
        out[id] = { ...r, findings: !r.did.length || ids.some((x) => second.missed.includes(x)) ? mine(id) : [...second.found.filter((f) => ids.includes(f.slide!)), ...mine(id).filter((f) => f.fix === "you" && !second.found.some((x) => x.check === f.check && ids.includes(x.slide!)))], use: r.did.length > 0 };
      }
      setOutcomes(out);
      setOrder(moved);
      setThemes(whole ? closestThemes(s.look!, featuredThemes).slice(0, 8) : []);
      // Whatever is still open now is for the author to decide.
      setFlowAfter((flow?.findings ?? findings.filter((f) => !f.slide)).map((f) => ({ ...f, fix: "you" })));
      setStage("fixed");
    } catch (e) {
      if (signal.aborted) return;
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
      setStage("report");
    } finally {
      if (!signal.aborted) setProgress(null);
    }
  };

  const fixed = stage === "fixed" || stage === "saving";
  const sequence = subject ? (fixed && useOrder && order ? order : subject.slides.map((x) => x.id)) : [];
  const result = subject ? sequence.flatMap((id) => { const o = outcomes[id]; return fixed && o?.use ? o.slides : subject.slides.filter((x) => x.id === id); }) : [];
  const open: Finding[] = fixed ? [
    ...sequence.flatMap((id) => (outcomes[id]?.use ? outcomes[id].findings : findings.filter((f) => f.slide === id))),
    ...(order && !useOrder ? findings.filter((f) => !f.slide) : flowAfter),
  ] : findings;
  const before = deckScore(subject?.slides.map((x) => x.id) ?? [], findings);
  const score = fixed ? deckScore(result.map((x) => x.id), open) : before;

  const save = async (): Promise<string | null> => {
    if (!subject) return null;
    setStage("saving"); setError("");
    try {
      // Pictures of an uploaded file only leave this computer now.
      const sources = [...new Set(result.flatMap((s) => [s.background?.image ?? "", ...s.elements.map((e) => (e.type === "image" ? e.src : ""))]).filter((u) => u.startsWith("blob:")))];
      const stored = new Map<string, string>();
      let done = 0;
      setProgress({ label: "Saving pictures", done, total: sources.length + 1 });
      await pool(sources, 4, async (u) => {
        stored.set(u, await uploadImage(await (await fetch(u)).blob(), "slide"));
        setProgress({ label: "Saving pictures", done: ++done, total: sources.length + 1 });
      });
      const real = (u: string) => stored.get(u) ?? u;
      const slides = result.map((s, i) => ({
        ...s, slideOrder: i, ...(s.background?.image && { background: { ...s.background, image: real(s.background.image) } }),
        elements: s.elements.map((e) => (e.type === "image" ? { ...e, src: real(e.src) } : e)),
      }));
      const res = await saveReviewed(`${subject.title} (improved)`, (theme ?? subject.theme).name, JSON.parse(JSON.stringify(slides)), subject.kind !== "own");
      if (!res.id) throw new Error(res.error ?? "The presentation could not be saved.");
      return res.id;
    } catch (e) {
      setError(e instanceof Error ? e.message : "The presentation could not be saved. Please try again.");
      setStage("fixed");
      return null;
    } finally {
      setProgress(null);
    }
  };

  /** After fixing, slides are numbered as they will be saved, the way the remaining problems name them. */
  const labelOf = (id: string) => {
    const was = (subject?.slides.findIndex((s) => s.id === id) ?? -1) + 1;
    if (!fixed || !subject) return `Slide ${was}`;
    const mine = outcomes[id]?.use ? outcomes[id].slides : [subject.slides[was - 1]];
    const at = result.findIndex((s) => s.id === mine[0].id) + 1;
    return `${mine.length > 1 ? `Slides ${at} to ${at + mine.length - 1}` : `Slide ${at}`}${at !== was ? `, was ${was}` : ""}`;
  };

  /** The whole review as others will see it. Slides become pictures, so nothing else of the file is given away. */
  const report = async (tick: (done: number, total: number) => void): Promise<Report> => {
    if (!subject) throw new Error("There is no report to share.");
    const look = theme ?? subject.theme;
    const used = (id: string) => (fixed && outcomes[id]?.use && outcomes[id].did.length ? outcomes[id] : null);
    const total = sequence.reduce((n, id) => n + 1 + (used(id)?.slides.length ?? 0), 0);
    let done = 0;
    let drawing: Promise<unknown> = Promise.resolve();
    const store = async (slide: DeckSlide, t: Theme, known?: string) => {
      // Slides are drawn one after another; pictures travel side by side.
      const shot = known ?? (await (drawing = drawing.then(() => shotOf(slide, t))) as string | undefined);
      if (!shot) throw new Error("A slide could not be drawn. Please try again.");
      const url = await uploadImage(await (await fetch(shot)).blob(), "slide");
      tick(++done, total);
      return url;
    };
    tick(0, total);
    const slides: ReportSlide[] = [];
    await pool(sequence, 4, async (id, i) => {
      const slide = subject.slides.find((s) => s.id === id)!, o = used(id);
      const picture = await store(slide, subject.theme, memory.current.judged?.shots[id]);
      const pictures = o ? await Promise.all(o.slides.map((s) => store(s, look))) : [];
      slides[i] = { label: labelOf(id), name: slide.slideName, picture, findings: findings.filter((f) => f.slide === id), ...(o && { after: { pictures, did: o.did, open: o.findings } }) };
    });
    return { title: subject.title, score, ...(fixed && { before }), improved: sequence.filter(used).length, whole: open.filter((f) => !f.slide), slides };
  };

  return {
    labelOf, report,
    stage, subject, progress, error, warnings, findings, open, outcomes, order, useOrder, setUseOrder, result, sequence, before, score, fixed, themes, theme: theme ?? subject?.theme, setTheme,
    choose: (id: string, use: boolean) => setOutcomes((o) => ({ ...o, [id]: { ...o[id], use } })), openFile, openOwn, fixAll, save, reset,
  };
};
