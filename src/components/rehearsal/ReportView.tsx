"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, Clock, Gauge, Lightbulb, MessageCircleQuestion, MessagesSquare, Pause, Play, Printer, RotateCcw, Square, Star } from "lucide-react";
import { SlideView } from "@/components/deck/SlideView";
import { Button } from "@/components/ui/button";
import { clock } from "@/lib/rehearsal/measure";
import type { Explained, Report, SlideReport } from "@/lib/rehearsal/types";
import { cn } from "@/lib/utils";
import { plural, Score } from "@/components/critic/parts";
import type { Past, Take } from "./useRehearsal";

const verdict = (n: number) => (n >= 90 ? "Excellent. You are ready" : n >= 75 ? "Good. A few things to polish" : n >= 55 ? "On the way. Practise once more" : "Keep practising. It gets better quickly");
const PACE = { slow: "Slow", good: "Comfortable", fast: "Fast" };
const EXPLAINED: Record<Explained, { label: string; tint: string }> = {
  full: { label: "Fully explained", tint: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300" }, partly: { label: "Partly explained", tint: "bg-amber-500/15 text-amber-800 dark:text-amber-300" },
  little: { label: "Hardly explained", tint: "bg-red-500/15 text-red-800 dark:text-red-300" }, skipped: { label: "Not explained", tint: "bg-red-500/15 text-red-800 dark:text-red-300" },
};

/** The spoken words, with fillers standing out. */
const Said: React.FC<{ text: string }> = ({ text }) => <>{text.split(/(\[\[.*?\]\])/).map((p, i) => (p.startsWith("[[") ? <mark key={i} className="rounded bg-amber-300/70 px-1 text-black dark:bg-amber-300/90">{p.slice(2, -2)}</mark> : p))}</>;

const Listen: React.FC<{ make: () => string | null }> = ({ make }) => {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [on, setOn] = useState(false);
  const stop = () => { const a = audio.current; if (a) { a.pause(); URL.revokeObjectURL(a.src); audio.current = null; } setOn(false); };
  useEffect(() => () => { const a = audio.current; if (a) { a.pause(); URL.revokeObjectURL(a.src); } }, []);
  const play = () => {
    if (on) { stop(); return; }
    const url = make();
    if (!url) return;
    audio.current = new Audio(url);
    audio.current.onended = stop;
    audio.current.play().then(() => setOn(true)).catch(stop);
  };
  return <button type="button" onClick={play} className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium outline-none transition hover:bg-accent focus-visible:ring-2 focus-visible:ring-blue-500 print:hidden">{on ? <Square className="h-3 w-3" /> : <Play className="h-3 w-3" />}{on ? "Stop" : "Hear yourself"}</button>;
};

const Stat: React.FC<{ icon: typeof Clock; label: string; value: string; note: string; tone?: "good" | "warn" }> = ({ icon: Icon, label, value, note, tone }) => (
  <div className="rounded-2xl border bg-card p-5"><p className="flex items-center gap-2 text-sm text-muted-foreground"><Icon className="h-4 w-4" />{label}</p>
    <p className={cn("mt-2 text-3xl font-semibold tabular-nums tracking-tight", tone === "good" && "text-emerald-600 dark:text-emerald-400", tone === "warn" && "text-amber-600 dark:text-amber-400")}>{value}</p><p className="mt-1 text-sm text-muted-foreground">{note}</p></div>
);

const SlideRow: React.FC<{ s: SlideReport; take: Take; longest: number; soundOf: (n: number) => string | null }> = ({ s, take, longest, soundOf }) => {
  const c = s.coach;
  return (
    <li className="report-card grid gap-5 rounded-2xl border bg-card p-4 sm:p-5 md:grid-cols-[260px_minmax(0,1fr)]">
      <div className="min-w-0"><div className="overflow-hidden rounded-xl border"><SlideView slide={take.subject.slides[s.n - 1]} theme={take.subject.theme} /></div>
        <div className="mt-3 flex items-center gap-3 text-sm tabular-nums"><span className="font-medium">{clock(s.seconds)}</span><span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-blue-600" style={{ width: `${Math.max(3, (s.seconds / longest) * 100)}%` }} /></span></div></div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-start justify-between gap-2"><h3 className="min-w-0 text-[15px] font-semibold"><span className="mr-2 font-normal text-muted-foreground">Slide {s.n}</span>{s.title}</h3>{s.words > 0 && <Listen make={() => soundOf(s.n)} />}</div>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
          {c && <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", EXPLAINED[c.explained].tint)}>{EXPLAINED[c.explained].label}</span>}
          {c && s.words > 5 && <span>Clarity {c.clarity} of 10</span>}{s.wpm !== null && <span>{s.wpm} words a minute</span>}{s.fillers > 0 && <span>{plural(s.fillers, "filler word")}</span>}{s.reading > 0.45 && s.words >= 15 && <span className="text-amber-700 dark:text-amber-400">Mostly read aloud</span>}
        </div>
        {c && <p className="mt-3 text-[15px] leading-relaxed">{c.note}</p>}
        {c?.missed && <p className="mt-1.5 text-sm"><span className="font-medium">Not mentioned: </span>{c.missed}</p>}
        {s.transcript && <details className="group mt-3 text-sm"><summary className="cursor-pointer font-medium text-blue-600 outline-none focus-visible:underline dark:text-blue-400 print:hidden">What you said</summary><p className="mt-2 rounded-xl bg-muted p-3.5 leading-relaxed"><Said text={s.transcript} /></p></details>}
      </div>
    </li>
  );
};

export const ReportView: React.FC<{ report: Report; take: Take; past: Past[]; soundOf: (n: number) => string | null; onAgain: () => void; onLeave: () => void }> = ({ report: r, take, past, soundOf, onAgain, onLeave }) => {
  const last = past[past.length - 1];
  const change = last ? r.score - last.score : 0;
  useEffect(() => {
    window.scrollTo({ top: 0 });
    // Paper is white, whatever the screen looks like. What was said is printed too.
    const root = document.documentElement;
    let dark = false, closed: HTMLDetailsElement[] = [];
    const before = () => { dark = root.classList.contains("dark"); root.classList.remove("dark"); closed = [...document.querySelectorAll<HTMLDetailsElement>(".report details:not([open])")]; closed.forEach((d) => { d.open = true; }); };
    const after = () => { if (dark) root.classList.add("dark"); closed.forEach((d) => { d.open = false; }); };
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => { window.removeEventListener("beforeprint", before); window.removeEventListener("afterprint", after); };
  }, []);
  const longest = Math.max(...r.slides.map((s) => s.seconds));
  const perMinute = r.fillerCount / Math.max(0.5, r.seconds / 60);
  return (
    <div className="report in-app space-y-6 pb-10">
      <section className="report-top report-card flex flex-col gap-6 rounded-3xl border bg-card p-6 shadow-sm sm:p-8 lg:flex-row lg:items-center">
        <Score value={r.score} />
        <div className="min-w-0 flex-1"><p className="text-sm text-muted-foreground">Rehearsal report</p><h1 className="mt-0.5 break-words text-2xl font-semibold tracking-tight">{take.subject.title}</h1><p className="mt-1.5 text-[15px]">{verdict(r.score)}</p>
          <p className="mt-1 text-sm text-muted-foreground">{r.slides.length < r.totalSlides ? `You rehearsed ${r.slides.length} of ${r.totalSlides} slides. ` : ""}{last ? (change > 0 ? `${change} points better than last time.` : change < 0 ? `Last time you had ${last.score}.` : "The same score as last time.") : ""}</p></div>
        <div className="flex shrink-0 flex-col gap-2.5 print:hidden"><Button size="lg" className="h-12 gap-2 rounded-xl bg-blue-600 px-6 text-[15px] text-white hover:bg-blue-700" onClick={onAgain}><RotateCcw className="h-4 w-4" />Rehearse again</Button>
          <Button variant="outline" className="h-11 gap-2 rounded-xl" onClick={() => window.print()}><Printer className="h-4 w-4" />Save as PDF</Button><Button variant="ghost" className="gap-2 rounded-xl" onClick={onLeave}><ArrowLeft className="h-4 w-4" />Other presentation</Button></div>
      </section>

      <section aria-label="Measured" className="report-checks grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={Clock} label="Total duration" value={clock(r.seconds)} note={r.target ? `Goal ${clock(r.target)}` : plural(r.slides.length, "slide")} tone={r.target && Math.abs(r.seconds - r.target) > Math.max(20, r.target * 0.1) ? "warn" : undefined} />
        <Stat icon={MessagesSquare} label="Filler words" value={String(r.fillerCount)} note={r.fillers.length ? r.fillers.slice(0, 3).map((f) => `${f.word} ${f.count}`).join(", ") : "None heard"} tone={perMinute > 3 ? "warn" : "good"} />
        <Stat icon={Gauge} label="Speaking speed" value={r.pace ? PACE[r.pace] : "Unknown"} note={r.wpm ? `${r.wpm} words a minute, aim for ${r.range[0]} to ${r.range[1]}` : "Too little speech to measure"} tone={r.pace ? (r.pace === "good" ? "good" : "warn") : undefined} />
        <Stat icon={Pause} label="Long pauses" value={String(r.pauses.length)} note={r.pauses.length ? `Longest ${Math.round(Math.max(...r.pauses.map((p) => p.seconds)))} seconds, on slide ${[...r.pauses].sort((a, b) => b.seconds - a.seconds)[0].slide + 1}` : "None over 3 seconds"} tone={r.pauses.length ? "warn" : "good"} />
      </section>

      <div className="report-pair grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <section aria-labelledby="advice" className="rounded-2xl border bg-card p-5 sm:p-6"><h2 id="advice" className="flex items-center gap-2 text-lg font-semibold tracking-tight"><Lightbulb className="h-5 w-5 text-amber-500" />What to improve</h2>
          {r.advice.length ? <ol className="mt-4 space-y-4">{r.advice.map((a, i) => <li key={i} className="flex gap-3.5"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs font-semibold text-white">{i + 1}</span><div className="min-w-0"><p className="font-medium">{a.title}</p><p className="mt-0.5 text-[15px] leading-relaxed text-muted-foreground">{a.how}</p></div></li>)}</ol> : <p className="mt-3 text-[15px]">Nothing important. Keep it exactly like this.</p>}
          {r.coach.strengths.length > 0 && <div className="mt-6 border-t pt-5"><h3 className="flex items-center gap-2 text-sm font-semibold"><Star className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />What you did well</h3><ul className="mt-2.5 space-y-2 text-[15px] leading-relaxed">{r.coach.strengths.map((s) => <li key={s}>{s}</li>)}</ul></div>}
        </section>
        <section aria-labelledby="score" className="rounded-2xl border bg-card p-5 sm:p-6"><h2 id="score" className="text-lg font-semibold tracking-tight">How the score is made</h2>
          <ul className="mt-4 space-y-4">{r.parts.map((p) => <li key={p.id}><div className="flex items-baseline justify-between gap-3 text-sm"><span className="font-medium">{p.label}</span><span className="tabular-nums">{p.score}<span className="text-muted-foreground"> of 100</span></span></div><div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted"><div className={cn("h-full rounded-full", p.score >= 80 ? "bg-emerald-500" : p.score >= 55 ? "bg-amber-500" : "bg-red-500")} style={{ width: `${Math.max(2, p.score)}%` }} /></div><p className="mt-1 text-xs text-muted-foreground">{p.detail}. Counts for {p.weight}%</p></li>)}</ul>
        </section>
      </div>

      <section aria-label="Opening and ending" className="report-pair grid gap-3 sm:grid-cols-2">{([["Your opening", r.coach.opening], ["Your ending", r.coach.ending]] as const).map(([label, v]) => <div key={label} className="rounded-2xl border bg-card p-5"><p className="flex items-center justify-between text-sm font-semibold">{label}<span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", v.verdict === "strong" ? EXPLAINED.full.tint : v.verdict === "fine" ? "bg-muted" : EXPLAINED.partly.tint)}>{{ strong: "Strong", fine: "Fine", weak: "Weak", missing: "Missing" }[v.verdict]}</span></p><p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{v.note}</p></div>)}</section>

      <section aria-labelledby="per-slide"><h2 id="per-slide" className="mb-3 text-lg font-semibold tracking-tight">Slide by slide</h2><ul className="space-y-4">{r.slides.map((s) => <SlideRow key={s.n} s={s} take={take} longest={longest} soundOf={soundOf} />)}</ul></section>

      {r.coach.questions.length > 0 && <section aria-labelledby="questions" className="rounded-2xl border bg-card p-5 sm:p-6"><h2 id="questions" className="flex items-center gap-2 text-lg font-semibold tracking-tight"><MessageCircleQuestion className="h-5 w-5 text-blue-600 dark:text-blue-400" />Be ready for these questions</h2><ul className="mt-4 grid gap-5 lg:grid-cols-3">{r.coach.questions.map((q) => <li key={q.question}><p className="font-medium leading-snug">{q.question}</p><p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{q.hint}</p></li>)}</ul></section>}
      <p className="text-sm text-muted-foreground">Time, speed and pauses are measured from your recording. Words and explanations are judged by AI, which can make mistakes.</p>
    </div>
  );
};
