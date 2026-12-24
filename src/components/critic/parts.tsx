"use client";

import React from "react";
import { ArrowRight, Image as ImageIcon, LayoutTemplate, Lightbulb, ListOrdered, Palette, ShieldQuestion, SpellCheck, Type, UserRound } from "lucide-react";
import { CHECKS, type CheckId, type Finding } from "@/lib/critic/types";
import { cn } from "@/lib/utils";

/** Pieces of a review that look the same in the Critic and on a shared report. */

export const ICONS: Record<CheckId, typeof Type> = { crowded: LayoutTemplate, title: Type, colours: Palette, idea: Lightbulb, images: ImageIcon, facts: ShieldQuestion, language: SpellCheck, flow: ListOrdered };
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const tone = (n: number) => (n >= 85 ? "text-emerald-500" : n >= 65 ? "text-amber-500" : "text-red-500");
export const verdict = (n: number) => (n >= 90 ? "Ready to present" : n >= 75 ? "Good, with a few things to improve" : n >= 55 ? "Needs some work" : "Needs a lot of work");

export const Score: React.FC<{ value: number; before?: number }> = ({ value, before }) => (
  <div className="relative h-32 w-32 shrink-0" role="img" aria-label={`Score ${value} of 100${before !== undefined ? `, before it was ${before}` : ""}`}>
    <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90"><circle cx="60" cy="60" r="52" fill="none" strokeWidth="9" className="stroke-muted" />
      <circle cx="60" cy="60" r="52" fill="none" strokeWidth="9" strokeLinecap="round" pathLength={100} strokeDasharray={`${value} 100`} className={cn("transition-[stroke-dasharray] duration-1000 motion-reduce:transition-none", tone(value))} stroke="currentColor" /></svg>
    <div className="absolute inset-0 flex flex-col items-center justify-center"><span className="text-4xl font-semibold tabular-nums tracking-tight">{value}</span><span className="text-xs text-muted-foreground">{before !== undefined ? `was ${before}` : "of 100"}</span></div>
  </div>
);

export const Problem: React.FC<{ f: Finding; n?: number; active?: boolean; shared?: boolean; onPoint?: (id: string | null) => void }> = ({ f, n, active, shared, onPoint }) => {
  const Icon = ICONS[f.check];
  const label = CHECKS.find((c) => c.id === f.check)!.label;
  return (
    <li onMouseEnter={() => onPoint?.(f.id)} onMouseLeave={() => onPoint?.(null)} className={cn("flex gap-3 rounded-xl p-2.5 transition-colors", active && "bg-accent")}>
      <span className={cn("mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold", f.level === "major" ? "bg-red-600 text-white" : "bg-amber-400 text-black")}>{n ?? <Icon className="h-3.5 w-3.5" />}</span>
      <div className="min-w-0 flex-1 text-sm leading-relaxed">
        <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground"><span className="inline-flex items-center gap-1"><Icon className="h-3 w-3" />{label}</span><span className={cn("font-medium", f.level === "major" ? "text-red-600 dark:text-red-400" : "text-amber-700 dark:text-amber-400")}>{f.level === "major" ? "Serious" : "Small"}</span></p>
        <p className="mt-0.5 text-[15px] font-medium leading-snug">{f.problem}</p>
        {f.why && <p className="mt-0.5 text-muted-foreground">{f.why}</p>}
        {f.corrections?.length ? (
          <ul className="mt-2 divide-y rounded-lg border text-[13px]">{f.corrections.map((c) => <li key={c.wrong} className="grid grid-cols-[1fr_auto_1fr] items-start gap-2 px-2.5 py-1.5"><span className="break-words text-red-700 line-through decoration-red-500/50 dark:text-red-300">{c.wrong}</span><ArrowRight aria-label="should be" className="mt-0.5 h-3.5 w-3.5 text-muted-foreground" /><span className="break-words font-medium text-emerald-700 dark:text-emerald-300">{c.right}</span></li>)}</ul>
        ) : <p className="mt-1.5"><span className="font-medium">How to fix: </span>{f.advice}</p>}
        {f.fix === "you" && <p className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-muted-foreground"><UserRound className="h-3 w-3" />{shared ? "Only the author can settle this" : "Only you can settle this"}</p>}
      </div>
    </li>
  );
};

/** Numbered marks that show where on the slide each problem is. */
export const Marks: React.FC<{ findings: Finding[]; active: string | null }> = ({ findings, active }) => (
  <div aria-hidden className="pointer-events-none absolute inset-0">
    {findings.flatMap((f, n) => (f.spots ?? []).map((p, k) => {
      const [l, t, r, b] = [Math.max(0, p.x - 6), Math.max(0, p.y - 4), Math.min(1280, p.x + p.w + 6), Math.min(720, p.y + p.h + 4)];
      const on = active === f.id, red = f.level === "major";
      return (
        <span key={`${f.id}-${k}`} className={cn("absolute rounded-[3px] border-2 transition-opacity", red ? "border-red-600" : "border-amber-500", on ? (red ? "bg-red-500/25" : "bg-amber-400/30") : active ? "opacity-20" : "opacity-90")}
          style={{ left: `${l / 12.8}%`, top: `${t / 7.2}%`, width: `${(r - l) / 12.8}%`, height: `${(b - t) / 7.2}%` }}>
          {k === 0 && <span className={cn("absolute flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold shadow", red ? "bg-red-600 text-white" : "bg-amber-400 text-black")} style={{ left: `${Math.min(n, 5) * 16}px`, top: t < 40 ? 0 : -10 }}>{n + 1}</span>}
        </span>
      );
    }))}
  </div>
);

