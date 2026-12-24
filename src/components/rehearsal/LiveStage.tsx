"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Mic, Pause, Play, StickyNote, X } from "lucide-react";
import { SlideView } from "@/components/deck/SlideView";
import { clock } from "@/lib/rehearsal/measure";
import type { Recorder } from "@/lib/rehearsal/recorder";
import { MAX_MINUTES } from "@/lib/rehearsal/types";
import { cn } from "@/lib/utils";
import type { Take } from "./useRehearsal";

const BARS = [0.45, 0.8, 1, 0.7, 0.4];

/** The rehearsal itself: the slide, a calm clock, and nothing that judges while you speak. */
export const LiveStage: React.FC<{ take: Take; recorder: Recorder; target: number; onFinish: () => void; onCancel: () => void }> = ({ take, recorder, target, onFinish, onCancel }) => {
  const { subject, info } = take, { slides, theme } = subject;
  const [index, setIndex] = useState(0);
  const [count, setCount] = useState(3);
  const [paused, setPaused] = useState(false);
  const [notes, setNotes] = useState(() => info.some((i) => i.notes));
  const [now, setNow] = useState({ all: 0, slide: 0 });
  const [level, setLevel] = useState(0);
  const from = useRef(0);
  const root = useRef<HTMLDivElement>(null);
  const live = count === 0;
  const latest = useRef({ index, live, paused });
  latest.current = { index, live, paused };

  const finish = useRef(onFinish);
  finish.current = onFinish;
  const go = useCallback((to: number) => {
    const { index: i, live: l } = latest.current;
    if (!l || to < 0 || to >= slides.length || to === i) return;
    recorder.show(to);
    from.current = recorder.seconds;
    setIndex(to);
  }, [recorder, slides.length]);
  const hold = useCallback(() => { const { live: l, paused: p } = latest.current; if (!l) return; if (p) recorder.resume(); else recorder.pause(); setPaused(!p); }, [recorder]);

  useEffect(() => {
    root.current?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    let lock: { release: () => Promise<void> } | undefined;
    (navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request("screen").then((l) => { lock = l; }).catch(() => {});
    recorder.onLost = () => finish.current();
    return () => { document.body.style.overflow = overflow; lock?.release().catch(() => {}); recorder.onLost = undefined; };
  }, [recorder]);
  useEffect(() => {
    if (count === 0) { recorder.start(0); return; }
    const t = setTimeout(() => setCount((c) => c - 1), 900);
    return () => clearTimeout(t);
  }, [count, recorder]);
  useEffect(() => {
    const t = setInterval(() => {
      setLevel(recorder.level);
      if (!latest.current.live) return;
      setNow({ all: recorder.seconds, slide: recorder.seconds - from.current });
      if (recorder.seconds >= MAX_MINUTES * 60) finish.current();
    }, 100);
    return () => clearInterval(t);
  }, [recorder]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.("button") && (e.key === " " || e.key === "Enter")) return;
      if (["ArrowRight", "ArrowDown", "PageDown", " "].includes(e.key)) go(latest.current.index + 1);
      else if (["ArrowLeft", "ArrowUp", "PageUp"].includes(e.key)) go(latest.current.index - 1);
      else if (e.key.toLowerCase() === "p") hold();
      else if (e.key.toLowerCase() === "n") setNotes((v) => !v);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, hold]);

  const last = index === slides.length - 1, over = target > 0 && now.all > target;
  const btn = "inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-white/15 px-4 text-sm font-medium text-white/90 outline-none transition hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-blue-400 disabled:opacity-35";
  return createPortal(
    <div ref={root} tabIndex={-1} role="dialog" aria-label="Rehearsal" className="fixed inset-0 z-[100] flex flex-col bg-[#0a0b0e] text-white outline-none">
      <header className="flex h-16 shrink-0 items-center gap-4 px-4 sm:px-6">
        <span className={cn("inline-flex items-center gap-2 text-sm", paused || !live ? "text-white/50" : "text-red-400")}><span className={cn("h-2.5 w-2.5 rounded-full", paused || !live ? "bg-white/40" : "bg-red-500 motion-safe:animate-pulse")} />{!live ? "Get ready" : paused ? "Paused" : "Recording"}</span>
        <span aria-label="Microphone level" className="flex h-6 items-center gap-[3px]">{BARS.map((b, i) => <span key={i} className="w-[3px] rounded-full bg-emerald-400 transition-[height] duration-100" style={{ height: `${Math.max(12, Math.min(100, Math.sqrt(level) * b * 130))}%` }} />)}</span>
        <div className="ml-auto text-right tabular-nums"><span className={cn("text-2xl font-semibold tracking-tight", over && "text-amber-400")}>{clock(now.all)}</span>{target > 0 && <span className="ml-2 text-sm text-white/50">of {clock(target)}</span>}</div>
        <button type="button" aria-label="Stop without a report" title="Stop without a report" onClick={() => { if (now.all < 10 || window.confirm("Stop and throw this recording away?")) onCancel(); }} className="rounded-lg p-2 text-white/60 hover:bg-white/10 hover:text-white"><X className="h-5 w-5" /></button>
      </header>

      <main className="grid min-h-0 flex-1 gap-5 px-4 pb-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex min-h-0 min-w-0 items-center justify-center">
          <div className="relative overflow-hidden rounded-xl shadow-2xl ring-1 ring-white/10" style={{ width: "min(100%, calc((100dvh - 13rem) * 16 / 9))" }}>
            <SlideView slide={slides[index]} theme={theme} />
            {!live && <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/70"><span key={count} className="text-8xl font-semibold tabular-nums motion-safe:animate-in motion-safe:zoom-in-50 motion-safe:fade-in">{count}</span><span className="mt-3 text-white/70">Start speaking when the count ends</span></div>}
          </div>
        </div>
        <aside className="hidden min-h-0 flex-col gap-5 lg:flex">
          <div><p className="mb-2 text-xs text-white/50">{last ? "This is the last slide" : "Next slide"}</p>{!last && <div className="overflow-hidden rounded-lg opacity-80 ring-1 ring-white/10"><SlideView slide={slides[index + 1]} theme={theme} /></div>}</div>
          {notes && <div className="min-h-0 flex-1 overflow-y-auto rounded-xl bg-white/5 p-4"><p className="mb-1.5 text-xs text-white/50">Your notes</p><p className="whitespace-pre-wrap text-[15px] leading-relaxed text-white/90">{info[index].notes || "No notes for this slide."}</p></div>}
        </aside>
        {notes && info[index].notes && <p className="max-h-32 overflow-y-auto whitespace-pre-wrap rounded-xl bg-white/5 p-3.5 text-sm leading-relaxed lg:hidden">{info[index].notes}</p>}
      </main>

      <footer className="flex shrink-0 flex-wrap items-center justify-center gap-2.5 border-t border-white/10 px-4 py-3.5">
        <button type="button" className={btn} disabled={!live || index === 0} onClick={() => go(index - 1)} aria-label="Previous slide"><ChevronLeft className="h-5 w-5" /></button>
        <span className="min-w-28 text-center text-sm tabular-nums text-white/75">Slide {index + 1} of {slides.length}<br /><span className="text-white/45">{clock(now.slide)}</span></span>
        <button type="button" className={btn} disabled={!live || last} onClick={() => go(index + 1)} aria-label="Next slide"><ChevronRight className="h-5 w-5" /></button>
        <button type="button" className={btn} disabled={!live} onClick={hold} title="Pause (P)">{paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}{paused ? "Continue" : "Pause"}</button>
        <button type="button" className={cn(btn, notes && "bg-white/10")} aria-pressed={notes} onClick={() => setNotes(!notes)} title="Notes (N)"><StickyNote className="h-4 w-4" /><span className="hidden sm:inline">Notes</span></button>
        <button type="button" disabled={!live} onClick={onFinish} className={cn("inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold outline-none transition focus-visible:ring-2 focus-visible:ring-blue-300 disabled:opacity-40", last ? "bg-blue-600 text-white hover:bg-blue-500" : "bg-white text-black hover:bg-white/90")}><Mic className="h-4 w-4" />Finish and get report</button>
      </footer>
    </div>, document.body
  );
};
