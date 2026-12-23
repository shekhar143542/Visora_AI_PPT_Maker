"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { DeckSlide } from "@/lib/deck/types";
import { completeSpec, draftSlide, finalSlide, picturesOf, type LiveSlide } from "@/lib/live/draft";
import { readSlides } from "@/lib/live/partial";
import type { LiveEvent } from "@/lib/live/protocol";

/** Characters shown per second. The AI writes faster than people can follow. */
const PACE = 165;
const MAX_PACE = 900;
/** A moment to look at each finished slide, in milliseconds. */
const REST = 550;

/** True while the AI writes something people do not see, such as speaker notes. No need to linger there. */
const hidden = (tail: string) => {
  const last = (keys: string[]) => Math.max(...keys.map((k) => tail.lastIndexOf(`"${k}"`)));
  return last(["notes", "imagePrompt", "layout", "count"]) > last(["title", "subtitle", "body", "text", "bullets", "value", "quote", "author", "table", "labels", "values"]);
};

export type LivePhase = "connecting" | "writing" | "pictures" | "done" | "stopped" | "error";

export interface LiveDeck {
  phase: LivePhase;
  slides: LiveSlide[];
  /** Pictures asked for and pictures that have arrived (or failed), for the slides shown so far. */
  pictures: { wanted: number; ready: number };
  pending: (slide: number) => boolean;
  error: string;
  stop: () => void;
  retry: () => void;
  /** The saved slides, once everything is ready. */
  result: DeckSlide[] | null;
}

export const useLiveDeck = (projectId: string, outlines: string[]): LiveDeck => {
  const [run, setRun] = useState(0);
  const [phase, setPhase] = useState<LivePhase>("connecting");
  const [shown, setShown] = useState(0);
  const [images, setImages] = useState<Map<string, string | null>>(new Map());
  const [error, setError] = useState("");
  const [result, setResult] = useState<DeckSlide[] | null>(null);
  const text = useRef("");
  const written = useRef(false);
  const abort = useRef<AbortController | null>(null);
  const doneCount = useRef(0);

  useEffect(() => {
    const control = new AbortController();
    abort.current = control;
    text.current = "";
    written.current = false;
    doneCount.current = 0;
    setPhase("connecting");
    setShown(0);
    setImages(new Map());
    setError("");
    setResult(null);

    const on = (e: LiveEvent) => {
      switch (e.t) {
        case "text": text.current += e.d; break;
        case "written": written.current = true; break;
        case "image": {
          const show = () => { if (!control.signal.aborted) setImages((m) => new Map(m).set(e.item === undefined ? `${e.slide}` : `${e.slide}.${e.item}`, e.src)); };
          if (!e.src) { show(); break; }
          // Download it first, so the shimmer gives way to the picture and never to an empty box.
          const img = new Image();
          img.onload = img.onerror = show;
          img.src = e.src;
          break;
        }
        case "done": written.current = true; setResult(e.slides); break;
        case "error": throw new Error(e.message);
      }
    };
    const listen = async () => {
      const res = await fetch("/api/presentations/stream", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ projectId }), signal: control.signal });
      if (!res.ok || !res.body) throw new Error(((await res.json().catch(() => null)) as { message?: string } | null)?.message ?? "The server could not start. Please try again.");
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      let finished = false;
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        const lines = buffer.split("\n");
        buffer = lines.pop()!;
        for (const line of lines) if (line) { const e = JSON.parse(line) as LiveEvent; on(e); finished ||= e.t === "done"; }
      }
      if (!finished) throw new Error("The connection was lost before the presentation was finished.");
    };
    // The short wait means a page that mounts twice, as in development, asks the AI only once.
    const timer = setTimeout(() => listen().catch((e: unknown) => {
      if (control.signal.aborted) return;
      setError(e instanceof TypeError ? "The connection was lost. Check your internet and try again." : e instanceof Error ? e.message : "Something went wrong.");
      setShown(text.current.length);
      setPhase("error");
    }), 60);
    return () => { clearTimeout(timer); control.abort(); };
  }, [projectId, run]);

  // Reveal the text at a steady pace, and catch up gently when far behind.
  useEffect(() => {
    if (phase === "stopped" || phase === "error" || phase === "done") return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let last = performance.now();
    let at = 0;
    let first = true;
    let finished = 0;
    let restUntil = 0;
    const id = setInterval(() => {
      const now = performance.now();
      const dt = Math.min(0.5, (now - last) / 1000);
      last = now;
      const all = text.current.length;
      if (!all) return;
      if (first) { first = false; setShown((n) => { at = n; return n; }); setPhase("writing"); }
      if (doneCount.current > finished) { finished = doneCount.current; restUntil = now + REST; }
      if (now < restUntil && !calm) return;
      const behind = all - at;
      const slow = hidden(text.current.slice(Math.max(0, Math.floor(at) - 1500), Math.floor(at))) ? MAX_PACE : PACE;
      at = calm ? all : Math.min(all, at + dt * Math.min(MAX_PACE, Math.max(slow, behind / 22)));
      setShown((n) => Math.max(n, Math.floor(at)));
    }, 33);
    return () => clearInterval(id);
    // Restarted for every run, not for each change of phase.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run, phase === "stopped" || phase === "error" || phase === "done"]);

  // Finished slides are built once and kept until one of their pictures arrives.
  const cache = useRef(new Map<string, LiveSlide>());
  useEffect(() => { cache.current.clear(); }, [run]);
  const read = useMemo(() => readSlides(text.current.slice(0, shown)).slice(0, outlines.length), [shown, outlines.length]);
  doneCount.current = read.filter((r) => r.done).length;
  const slides = useMemo(() => {
    const out: LiveSlide[] = [];
    for (let i = 0; i < read.length; i++) {
      if (!read[i].done) { const d = draftSlide(read[i].raw, i); if (d) out.push(d); break; }
      const mine = [...images].filter(([k]) => k === `${i}` || k.startsWith(`${i}.`)).map(([k, v]) => k + v).join("|");
      const key = `${i}#${mine}`;
      let s = cache.current.get(key);
      if (!s) cache.current.set(key, (s = finalSlide(read[i].raw, i, outlines[i], images)));
      out.push(s);
    }
    return out;
  }, [read, images, outlines]);

  const wanted = useMemo(() => read.flatMap((r, i) => (r.done ? picturesOf(completeSpec(r.raw, outlines[i])).map((p) => (p.item === undefined ? `${i}` : `${i}.${p.item}`)) : [])), [read, outlines]);
  const ready = wanted.filter((k) => images.has(k)).length;
  const pending = useCallback((slide: number) => wanted.some((k) => (k === `${slide}` || k.startsWith(`${slide}.`)) && !images.has(k)), [wanted, images]);

  const caughtUp = written.current && shown >= text.current.length;
  useEffect(() => {
    if (phase === "writing" && caughtUp) setPhase("pictures");
    if (phase === "pictures" && result) setPhase("done");
  }, [phase, caughtUp, result]);

  const stop = useCallback(() => { abort.current?.abort(); setShown(text.current.length); setPhase("stopped"); }, []);
  const retry = useCallback(() => setRun((n) => n + 1), []);
  return { phase, slides, pictures: { wanted: wanted.length, ready }, pending, error, stop, retry, result };
};
