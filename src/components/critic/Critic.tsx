"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, CheckCircle2, ChevronDown, CircleAlert, ClipboardCheck, Crown, FileUp, Loader2, RotateCcw, Save, WandSparkles } from "lucide-react";
import type { SharedItem } from "@/actions/share";
import { SlideView } from "@/components/deck/SlideView";
import { usePlan } from "@/components/plan/PlanProvider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { CHECKS, type CheckId, type Finding } from "@/lib/critic/types";
import type { Theme } from "@/lib/types";
import type { DeckSlide } from "@/lib/deck/types";
import { cn, timeAgo } from "@/lib/utils";
import { ICONS, Marks, plural, Problem, Score, verdict } from "./parts";
import { ShareButton, SharedList } from "./Share";
import { useCritic, type Outcome } from "./useCritic";

const LOCKED = "The AI Critic is part of Premium. It reviews every slide of a presentation and fixes what it finds.";
const Toggle: React.FC<{ on: boolean; disabled: boolean; onChange: (on: boolean) => void; children: React.ReactNode; className?: string }> = ({ on, disabled, onChange, children, className }) => (
  <button type="button" role="switch" aria-checked={on} disabled={disabled} onClick={() => onChange(!on)} className={cn("flex items-start gap-3 text-left text-sm font-medium outline-none focus-visible:underline disabled:opacity-60", className)}>
    <span aria-hidden className={cn("mt-px flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors", on ? "bg-emerald-600" : "bg-foreground/25")}><span className={cn("h-4 w-4 rounded-full bg-white shadow transition-transform", on && "translate-x-4")} /></span><span>{children}</span>
  </button>
);
/* ------------------------------------------------------------------ choosing a presentation */

interface Mine { id: string; title: string; updatedAt: string }

const Start: React.FC<{ mine: Mine[]; shared: SharedItem[]; error: string; onFile: (f: File) => void; onOwn: (id: string) => void }> = ({ mine, shared, error, onFile, onOwn }) => {
  const plan = usePlan();
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [all, setAll] = useState(false);
  const guard = (go: () => void) => (plan.can("critic") ? go() : plan.upgrade(LOCKED));
  return (
    <div className="space-y-8">
      <section className="grid overflow-hidden rounded-3xl bg-[#0b1024] text-white shadow-xl shadow-blue-950/20 ring-1 ring-white/10 lg:grid-cols-[1.05fr_1fr]">
        <div className="px-6 py-9 sm:px-10 sm:py-12">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 px-3 py-1 text-xs font-medium text-amber-200"><Crown className="h-3.5 w-3.5" />Premium</p>
          <h1 className="mt-4 text-balance text-3xl font-semibold tracking-tight sm:text-4xl">AI Presentation Critic</h1>
          <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-white/75">Get an honest review of a presentation you already have, then fix what it finds with one click. Your original is never changed.</p>
          <ul className="mt-7 grid gap-x-6 gap-y-3 sm:grid-cols-2">{CHECKS.map((c) => { const Icon = ICONS[c.id]; return <li key={c.id} className="flex items-start gap-2.5 text-sm text-white/85"><Icon className="mt-0.5 h-4 w-4 shrink-0 text-blue-300" />{c.asks}</li>; })}</ul>
        </div>
        <div className="p-5 sm:p-7 lg:pl-0">
          <button type="button" onClick={() => guard(() => input.current?.click())} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f) guard(() => onFile(f)); }}
            className={cn("flex h-full min-h-64 w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center outline-none transition focus-visible:ring-2 focus-visible:ring-blue-400", over ? "border-blue-400 bg-blue-500/20" : "border-white/25 bg-white/5 hover:border-white/50 hover:bg-white/10")}>
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-[#0b1024]"><FileUp className="h-6 w-6" /></span>
            <span className="mt-5 text-lg font-semibold">{over ? "Drop it here" : "Choose a file to review"}</span>
            <span className="mt-1 text-sm text-white/65">PowerPoint (.pptx) or PDF, up to 60 slides</span>
          </button>
          <input ref={input} type="file" hidden accept=".pptx,.pdf,.ppt" aria-label="Presentation file" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onFile(f); }} />
        </div>
      </section>
      {error && <p role="alert" className="flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300"><CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />{error}</p>}
      {mine.length > 0 && (
        <section aria-labelledby="own-title">
          <h2 id="own-title" className="mb-3 text-lg font-semibold tracking-tight">Or review one you made in Visora</h2>
          <ul className="divide-y overflow-hidden rounded-2xl border bg-card">{(all ? mine : mine.slice(0, 6)).map((p) => (
            <li key={p.id}><button type="button" onClick={() => guard(() => onOwn(p.id))} className="group flex w-full items-center gap-4 px-5 py-3.5 text-left outline-none transition hover:bg-accent focus-visible:bg-accent">
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{p.title}</span><span className="shrink-0 text-xs text-muted-foreground" suppressHydrationWarning>{timeAgo(p.updatedAt)}</span>
              <span className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-blue-600 dark:text-blue-400">Review<ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" /></span></button></li>))}</ul>
          {mine.length > 6 && !all && <Button variant="ghost" className="mt-2 gap-1.5" onClick={() => setAll(true)}>Show all {mine.length}<ChevronDown className="h-4 w-4" /></Button>}
        </section>
      )}
      <SharedList initial={shared} />
    </div>
  );
};

/* ------------------------------------------------------------------ the report */

const Thumb: React.FC<{ slide: DeckSlide; theme: Theme; label?: string; onOpen: () => void; dim?: boolean; children?: React.ReactNode }> = ({ slide, theme, label, onOpen, dim, children }) => (
  <figure className="min-w-0">
    <button type="button" onClick={onOpen} aria-label={`Enlarge ${label ? `${label.toLowerCase()}: ` : ""}${slide.slideName}`} className={cn("relative block w-full overflow-hidden rounded-xl border bg-muted shadow-sm outline-none transition hover:shadow-lg focus-visible:ring-2 focus-visible:ring-blue-500", dim && "opacity-55")}><SlideView slide={slide} theme={theme} />{children}</button>
    {label && <figcaption className="mt-1.5 text-xs font-medium text-muted-foreground">{label}</figcaption>}
  </figure>
);

const SlideCard: React.FC<{ slide: DeckSlide; label: string; was: Theme; theme: Theme; findings: Finding[]; outcome?: Outcome; busy: boolean; onUse: (use: boolean) => void; onOpen: (s: DeckSlide, t: Theme) => void }> = ({ slide, label, was, theme, findings, outcome, busy, onUse, onOpen }) => {
  const [active, setActive] = useState<string | null>(null);
  const changed = !!outcome?.did.length;
  const left = outcome?.use ? outcome.findings : findings;
  return (
    <li className="rounded-2xl border bg-card p-4 [contain-intrinsic-size:auto_420px] [content-visibility:auto] sm:p-5">
      <h3 className="mb-4 flex items-baseline gap-2 text-sm"><span className="shrink-0 text-muted-foreground">{label}</span><span className="truncate font-semibold">{slide.slideName}</span></h3>
      {changed ? (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
          <div className="space-y-4">
            <Thumb slide={slide} theme={was} label="Before" dim={outcome.use} onOpen={() => onOpen(slide, was)} />
            <div className="rounded-xl bg-emerald-500/10 p-3.5">
              <ul className="space-y-1.5 text-sm">{outcome.did.map((d) => <li key={d} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />{d}</li>)}</ul>
              <Toggle on={outcome.use} disabled={busy} onChange={onUse} className="mt-3 w-full border-t border-emerald-600/20 pt-3">{outcome.use ? "Using the improved version" : "Keeping my original"}</Toggle>
            </div>
          </div>
          <div className={cn("grid min-w-0 content-start gap-4", outcome.slides.length > 1 && "sm:grid-cols-2")}>{outcome.slides.map((s, i) => <Thumb key={s.id} slide={s} theme={theme} label={outcome.slides.length > 1 ? `After, part ${i + 1}` : "After"} dim={!outcome.use} onOpen={() => onOpen(s, theme)} />)}
            {left.length > 0 && <div className="sm:col-span-full"><p className="text-xs font-medium text-muted-foreground">Still open</p><ul className="mt-1">{left.map((f) => <Problem key={f.id} f={f} />)}</ul></div>}</div>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          <Thumb slide={slide} theme={was} onOpen={() => onOpen(slide, was)}><Marks findings={left} active={active} /></Thumb>
          <div className="min-w-0">
            {outcome?.problem && <p className="mb-2 text-sm text-muted-foreground">{outcome.problem}</p>}
            {left.length ? <ul className="-mt-2 space-y-1">{left.map((f, n) => <Problem key={f.id} f={f} n={n + 1} active={active === f.id} onPoint={setActive} />)}</ul> : <p className="flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-400"><CheckCircle2 className="h-4 w-4" />No problems found</p>}
          </div>
        </div>
      )}
    </li>
  );
};

/* ------------------------------------------------------------------ the page */

export const Critic: React.FC<{ mine: Mine[]; shared: SharedItem[] }> = ({ mine, shared }) => {
  const c = useCritic();
  const router = useRouter();
  const [filter, setFilter] = useState<CheckId | null>(null);
  const [big, setBig] = useState<{ slide: DeckSlide; theme: Theme } | null>(null);
  const [leaving, setLeaving] = useState(false);
  const { stage, subject, progress } = c;
  const unsaved = (c.fixed || stage === "fixing") && !leaving;
  useEffect(() => {
    if (!unsaved) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);
  useEffect(() => { setFilter(null); window.scrollTo({ top: 0 }); }, [stage === "report", stage === "fixed"]); // eslint-disable-line react-hooks/exhaustive-deps

  if (stage === "start") return <Start mine={mine} shared={shared} error={c.error} onFile={c.openFile} onOwn={c.openOwn} />;

  const bar = progress && (
    <div className="w-full max-w-md" role="status"><div className="flex justify-between text-sm"><span className="font-medium">{progress.label}</span><span className="tabular-nums text-muted-foreground">{progress.done} of {progress.total}</span></div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-blue-600 transition-[width] duration-500" style={{ width: `${Math.max(4, (progress.done / Math.max(1, progress.total)) * 100)}%` }} /></div></div>
  );
  if (stage === "working" || !subject) return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-6 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600/10 text-blue-600 dark:text-blue-400"><ClipboardCheck className="h-7 w-7" /></span>
      <div><h1 className="text-2xl font-semibold tracking-tight">{subject?.title ?? "Getting started"}</h1><p className="mt-1.5 text-sm text-muted-foreground">Every slide is read the way your audience will see it. This takes about half a minute.</p></div>
      {bar}<Button variant="outline" onClick={c.reset}>Cancel</Button>
    </div>
  );

  const fixable = c.findings.filter((f) => f.fix === "auto").length;
  const mineLeft = c.open.filter((f) => f.fix === "you").length;
  const whole = c.open.filter((f) => !f.slide);
  const position = new Map(subject.slides.map((s, i) => [s.id, i + 1]));
  const slidesOf = (id: string) => subject.slides.find((s) => s.id === id)!;
  const openOn = (id: string) => (c.fixed && c.outcomes[id]?.use ? c.outcomes[id].findings : c.findings.filter((f) => f.slide === id));
  const shown = c.sequence.filter((id) => !filter || openOn(id).some((f) => f.check === filter));
  const busy = stage === "fixing" || stage === "saving";
  const go = async () => { const id = await c.save(); if (id) { setLeaving(true); router.push(`/presentation/${id}`); } };
  const again = () => { if (!unsaved || window.confirm("Leave without saving the improved presentation?")) c.reset(); };

  return (
    <div className="space-y-6 pb-10">
      <section className="flex flex-col gap-6 rounded-3xl border bg-card p-6 shadow-sm sm:p-8 lg:flex-row lg:items-center">
        <Score value={c.score} before={c.fixed ? c.before : undefined} />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl font-semibold tracking-tight">{subject.title}</h1>
          <p className="mt-1 text-[15px]">{verdict(c.score)}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {c.fixed ? `${plural(Object.values(c.outcomes).filter((o) => o.did.length).length, "slide")} improved. ${mineLeft ? `${plural(mineLeft, "point")} only you can settle. ` : ""}Your original has not been changed.`
              : `${plural(subject.slides.length, "slide")} reviewed, ${c.findings.length ? plural(c.findings.length, "problem") : "no problems"} found.${fixable ? ` ${fixable} can be fixed for you.` : ""}`}</p>
        </div>
        <div className="flex shrink-0 flex-col gap-2.5 lg:items-end">
          {stage === "report" && fixable > 0 && <Button size="lg" className="h-12 gap-2 rounded-xl bg-blue-600 px-6 text-[15px] text-white hover:bg-blue-700" onClick={c.fixAll}><WandSparkles className="h-4 w-4" />Fix all issues</Button>}
          {c.fixed && <Button size="lg" disabled={busy} className="h-12 gap-2 rounded-xl bg-blue-600 px-6 text-[15px] text-white hover:bg-blue-700" onClick={go}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{busy ? "Saving" : "Save as a new presentation"}</Button>}
          {!busy && <ShareButton key={`${stage}-${c.score}-${c.theme?.name}`} title={subject.title} make={c.report} />}
          {busy ? bar && <div className="w-72">{bar}</div> : <Button variant="ghost" className="gap-2 rounded-xl" onClick={again}><RotateCcw className="h-4 w-4" />Review another</Button>}
        </div>
      </section>
      {c.error && <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">{c.error}</p>}
      {c.warnings.map((w) => <p key={w} className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm">{w}</p>)}

      <section aria-label="What was checked" className="grid grid-cols-2 gap-2.5 lg:grid-cols-4 2xl:grid-cols-8">
        {CHECKS.map((k) => {
          const n = c.open.filter((f) => f.check === k.id).length, Icon = ICONS[k.id];
          return (
            <button key={k.id} type="button" disabled={!n} aria-pressed={filter === k.id} onClick={() => setFilter(filter === k.id ? null : k.id)}
              className={cn("rounded-2xl border bg-card p-4 text-left outline-none transition focus-visible:ring-2 focus-visible:ring-blue-500", n && "hover:border-foreground/25 hover:shadow-md", filter === k.id && "border-blue-600 ring-1 ring-blue-600")}>
              <Icon className={cn("h-5 w-5", n ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400")} />
              <span className="mt-3 block text-sm font-semibold leading-snug">{k.label}</span><span className="mt-0.5 block text-xs text-muted-foreground">{n ? plural(n, "problem") : "All good"}</span>
            </button>
          );
        })}
      </section>

      {c.fixed && c.themes.length > 0 && (
        <section aria-labelledby="look-title" className="rounded-2xl border bg-card p-5">
          <h2 id="look-title" className="text-sm font-semibold">Look of the new slides</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">Chosen to match your file. You can also change it later in the editor.</p>
          <div role="radiogroup" aria-label="Look" className="mt-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4 2xl:grid-cols-8">{c.themes.map((t) => (
            <button key={t.name} type="button" role="radio" aria-checked={c.theme?.name === t.name} disabled={busy} onClick={() => c.setTheme(t)} className={cn("overflow-hidden rounded-xl border text-left outline-none transition hover:shadow-md focus-visible:ring-2 focus-visible:ring-blue-500", c.theme?.name === t.name && "border-blue-600 ring-2 ring-blue-600")}>
              <span className="flex h-14 items-center justify-between px-3" style={{ background: t.gradientBackground ?? t.slideBackgroundColor, color: t.fontColor, fontFamily: t.headingFont, fontWeight: t.headingWeight }}><span className="text-lg">Aa</span><span className="h-3.5 w-9 rounded-full" style={{ background: t.accentColor }} /></span>
              <span className="block truncate px-3 py-2 text-xs font-medium">{t.name}</span></button>))}</div>
        </section>
      )}

      {(whole.length > 0 || (c.fixed && c.order)) && (!filter || filter === "flow") && (
        <section aria-labelledby="flow-title" className="rounded-2xl border bg-card p-5">
          <h2 id="flow-title" className="text-sm font-semibold">The whole presentation</h2>
          {c.fixed && c.order && <Toggle on={c.useOrder} disabled={busy} onChange={c.setUseOrder} className="mt-3 w-full rounded-xl bg-emerald-500/10 p-3.5">{c.useOrder ? `Slides were moved into a clearer order. Your slides are now in this order: ${c.order.map((id) => position.get(id)).join(", ")}` : "Keeping my original order"}</Toggle>}
          {whole.length > 0 && <ul className="mt-4 space-y-3">{whole.map((f) => <Problem key={f.id} f={f} />)}</ul>}
        </section>
      )}

      <section aria-label="Slides">
        {filter && <div className="mb-3 flex items-center gap-3 text-sm"><span>{filter === "flow" ? "This is about the whole presentation." : `${plural(shown.length, "slide")} with this problem`}</span><Button variant="outline" size="sm" onClick={() => setFilter(null)}>Show all slides</Button></div>}
        <ul className="space-y-4">{filter !== "flow" && shown.map((id) => (
          <SlideCard key={id} slide={slidesOf(id)} label={c.labelOf(id)} was={subject.theme} theme={c.theme!} findings={c.findings.filter((f) => f.slide === id)} outcome={c.fixed ? c.outcomes[id] : undefined} busy={busy} onUse={(u) => c.choose(id, u)} onOpen={(slide, theme) => setBig({ slide, theme })} />))}</ul>
      </section>

      <Dialog open={!!big} onOpenChange={(o) => { if (!o) setBig(null); }}><DialogContent className="max-w-[min(1200px,94vw)] gap-3 p-4 sm:p-5"><DialogTitle className="truncate pr-8 text-base">{big?.slide.slideName}</DialogTitle>{big && <div className="overflow-hidden rounded-xl border"><SlideView slide={big.slide} theme={big.theme} /></div>}{big?.slide.notes && <div className="max-h-40 overflow-y-auto whitespace-pre-wrap rounded-xl bg-muted p-3.5 text-sm"><p className="mb-1 font-medium">Speaker notes</p>{big.slide.notes}</div>}</DialogContent></Dialog>
    </div>
  );
};
