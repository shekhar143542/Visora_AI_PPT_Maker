"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ChevronDown, CircleAlert, Clock, Crown, FileUp, Gauge, Loader2, MessagesSquare, Mic, Pause, Play, Presentation, Sparkles } from "lucide-react";
import { SlideView } from "@/components/deck/SlideView";
import { usePlan } from "@/components/plan/PlanProvider";
import { Button } from "@/components/ui/button";
import { REHEARSAL_LOCKED } from "@/lib/rehearsal/locked";
import { cn, timeAgo } from "@/lib/utils";
import { LiveStage } from "./LiveStage";
import { ReportView } from "./ReportView";
import { useRehearsal } from "./useRehearsal";

interface Mine { id: string; title: string; updatedAt: string }
const HEARS = [[Gauge, "How fast you speak"], [MessagesSquare, "Every um, uh and actually"], [Pause, "Pauses that are too long"], [Clock, "The time on each slide"], [Presentation, "Whether you explain each slide"], [Sparkles, "How clear your words are"]] as const;
const GOALS = [0, 3, 5, 10, 15, 20];

const Problem: React.FC<{ children: React.ReactNode }> = ({ children }) => <p role="alert" className="flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300"><CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />{children}</p>;

export const Rehearsal: React.FC<{ mine: Mine[] }> = ({ mine }) => {
  const c = useRehearsal();
  const plan = usePlan();
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [all, setAll] = useState(false);
  const [mic, setMic] = useState<"off" | "asking" | "on">("off");
  const [level, setLevel] = useState(0);
  const [heard, setHeard] = useState(false);
  const guard = (go: () => void) => (plan.can("rehearsal") ? go() : plan.upgrade(REHEARSAL_LOCKED));
  const { recorder, stage, take } = c;

  useEffect(() => { if (stage !== "ready" && stage !== "live") { setMic("off"); setHeard(false); } if (stage === "ready" && !recorder.current) { setMic("off"); setHeard(false); } }, [stage, recorder]);
  useEffect(() => {
    if (mic !== "on" || stage !== "ready") return;
    const t = setInterval(() => { const l = recorder.current?.level ?? 0; setLevel(l); if (l > 0.06) setHeard(true); }, 80);
    return () => clearInterval(t);
  }, [mic, stage, recorder]);
  useEffect(() => {
    if (stage !== "live" && stage !== "working") return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [stage]);

  const turnOn = async () => { setMic("asking"); try { await c.openMic(); setMic("on"); return true; } catch (e) { c.setError(e instanceof Error ? e.message : "The microphone could not be started."); setMic("off"); return false; } };
  const start = async () => { if (mic === "on" || (await turnOn())) c.setStage("live"); };

  if (stage === "live" && take && recorder.current) return <LiveStage take={take} recorder={recorder.current} target={c.target * 60} onFinish={c.finish} onCancel={c.cancel} />;
  if (stage === "report" && take && c.report) return <ReportView report={c.report} take={take} past={c.past} soundOf={c.soundOf} onAgain={c.again} onLeave={c.leave} />;

  if (stage === "working" || stage === "opening") return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-6 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600/10 text-blue-600 dark:text-blue-400"><Mic className="h-7 w-7" /></span>
      <div><h1 className="text-2xl font-semibold tracking-tight">{stage === "opening" ? "Opening your presentation" : c.error ? "Your report is not ready yet" : "Well done. Your report is coming"}</h1>{stage === "working" && !c.error && <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">Your words are being compared with your slides. Please keep this page open.</p>}</div>
      {c.error ? <><Problem>{c.error}</Problem><div className="flex gap-2.5"><Button className="h-11 rounded-xl bg-blue-600 px-6 text-white hover:bg-blue-700" onClick={c.analyse}>Try again</Button><Button variant="outline" className="h-11 rounded-xl" onClick={() => { if (window.confirm("Throw this recording away?")) c.again(); }}>Throw it away</Button></div></>
        : c.progress ? <div className="w-full max-w-md" role="status"><div className="flex justify-between text-sm"><span className="font-medium">{c.progress.label}</span><span className="tabular-nums text-muted-foreground">{c.progress.done} of {c.progress.total}</span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-blue-600 transition-[width] duration-500" style={{ width: `${Math.max(5, (c.progress.done / Math.max(1, c.progress.total)) * 100)}%` }} /></div></div> : <Loader2 className="h-5 w-5 animate-spin" />}
    </div>
  );

  if (stage === "ready" && take) {
    const last = c.past[c.past.length - 1];
    return (
      <div className="mx-auto max-w-5xl space-y-6">
        <Button variant="ghost" className="-ml-3 gap-2" onClick={c.leave}><ArrowLeft className="h-4 w-4" />Other presentation</Button>
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-start">
          <div><div className="overflow-hidden rounded-2xl border shadow-lg"><SlideView slide={take.subject.slides[0]} theme={take.subject.theme} /></div>
            <h1 className="mt-5 text-2xl font-semibold tracking-tight">{take.subject.title}</h1><p className="mt-1 text-sm text-muted-foreground">{take.info.length} {take.info.length === 1 ? "slide" : "slides"}{last ? `. Last rehearsal ${last.score} of 100, ${timeAgo(last.at)}` : ""}</p></div>
          <div className="space-y-6 rounded-2xl border bg-card p-5 sm:p-6">
            <fieldset><legend className="text-sm font-semibold">How long may you speak?</legend><div className="mt-2.5 flex flex-wrap gap-2">{GOALS.map((g) => <button key={g} type="button" aria-pressed={c.target === g} onClick={() => c.setTarget(g)} className={cn("h-9 rounded-lg border px-3.5 text-sm outline-none transition hover:bg-accent focus-visible:ring-2 focus-visible:ring-blue-500", c.target === g && "border-blue-600 bg-blue-600 text-white hover:bg-blue-600")}>{g ? `${g} min` : "No limit"}</button>)}</div></fieldset>
            <div><p className="text-sm font-semibold">Microphone</p>
              {mic === "on" ? <div className="mt-2.5"><div className="h-2.5 overflow-hidden rounded-full bg-muted" role="meter" aria-label="Microphone level" aria-valuenow={Math.round(level * 100)}><div className="h-full rounded-full bg-emerald-500 transition-[width] duration-75" style={{ width: `${Math.min(100, Math.sqrt(level) * 115)}%` }} /></div><p className="mt-2 text-sm text-muted-foreground">{heard ? "We can hear you." : "Say a few words. The bar should move."}</p></div>
                : <Button variant="outline" className="mt-2.5 gap-2 rounded-xl" disabled={mic === "asking"} onClick={turnOn}>{mic === "asking" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mic className="h-4 w-4" />}Test microphone</Button>}</div>
            {c.error && <Problem>{c.error}</Problem>}
            <Button disabled={mic === "asking"} onClick={start} className="h-12 w-full gap-2 rounded-xl bg-blue-600 text-[15px] text-white hover:bg-blue-700"><Play className="h-4 w-4" />Start rehearsal</Button>
            <p className="text-xs leading-relaxed text-muted-foreground">Speak as you would to your audience, and move on with the arrow keys. Your voice is sent to an outside AI service to be written down, and that service may use it to improve its products. Visora does not store it.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <section className="grid overflow-hidden rounded-3xl bg-[#0b1024] text-white shadow-xl shadow-blue-950/20 ring-1 ring-white/10 lg:grid-cols-[1.05fr_1fr]">
        <div className="px-6 py-9 sm:px-10 sm:py-12">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 px-3 py-1 text-xs font-medium text-amber-200"><Crown className="h-3.5 w-3.5" />Premium</p>
          <h1 className="mt-4 text-balance text-3xl font-semibold tracking-tight sm:text-4xl">AI Rehearsal Coach</h1>
          <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-white/75">Practise your talk out loud before it counts. The coach listens, compares your words with your slides, and tells you exactly what to improve.</p>
          <ul className="mt-7 grid gap-x-6 gap-y-3 sm:grid-cols-2">{HEARS.map(([Icon, t]) => <li key={t} className="flex items-start gap-2.5 text-sm text-white/85"><Icon className="mt-0.5 h-4 w-4 shrink-0 text-blue-300" />{t}</li>)}</ul>
        </div>
        <div className="p-5 sm:p-7 lg:pl-0">
          <button type="button" onClick={() => guard(() => input.current?.click())} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f) guard(() => c.openFile(f)); }}
            className={cn("flex h-full min-h-64 w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center outline-none transition focus-visible:ring-2 focus-visible:ring-blue-400", over ? "border-blue-400 bg-blue-500/20" : "border-white/25 bg-white/5 hover:border-white/50 hover:bg-white/10")}>
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-[#0b1024]"><FileUp className="h-6 w-6" /></span><span className="mt-5 text-lg font-semibold">{over ? "Drop it here" : "Choose a file to rehearse"}</span><span className="mt-1 text-sm text-white/65">PowerPoint (.pptx) or PDF, up to 60 slides</span>
          </button>
          <input ref={input} type="file" hidden accept=".pptx,.pdf,.ppt" aria-label="Presentation file" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) c.openFile(f); }} />
        </div>
      </section>
      {c.error && <Problem>{c.error}</Problem>}
      {mine.length > 0 && <section aria-labelledby="own-title"><h2 id="own-title" className="mb-3 text-lg font-semibold tracking-tight">Or rehearse one you made in Visora</h2>
        <ul className="divide-y overflow-hidden rounded-2xl border bg-card">{(all ? mine : mine.slice(0, 6)).map((p) => <li key={p.id}><button type="button" onClick={() => guard(() => c.openOwn(p.id))} className="group flex w-full items-center gap-4 px-5 py-3.5 text-left outline-none transition hover:bg-accent focus-visible:bg-accent"><span className="min-w-0 flex-1 truncate text-sm font-medium">{p.title}</span><span className="shrink-0 text-xs text-muted-foreground" suppressHydrationWarning>{timeAgo(p.updatedAt)}</span><span className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-blue-600 dark:text-blue-400">Rehearse<ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" /></span></button></li>)}</ul>
        {mine.length > 6 && !all && <Button variant="ghost" className="mt-2 gap-1.5" onClick={() => setAll(true)}>Show all {mine.length}<ChevronDown className="h-4 w-4" /></Button>}</section>}
    </div>
  );
};
