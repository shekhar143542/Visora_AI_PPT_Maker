"use client";

import React, { useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { AlertCircle, Check, Loader2, Lock, PencilLine, Shuffle, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { classicThemes, featuredThemes, THEME_COLLECTIONS, themesIn } from "@/lib/deck/themes";
import { getPalette } from "@/lib/deck/palette";
import { ThemeDecor } from "@/components/deck/ThemeDecor";
import type { Theme } from "@/lib/types";
import { cn } from "@/lib/utils";
import { LIMIT_MESSAGE } from "@/lib/plan";
import { usePlan } from "@/components/plan/PlanProvider";

const FILTERS = ["All", "Light", "Dark", ...THEME_COLLECTIONS] as const;
type Filter = (typeof FILTERS)[number];

const pick = (f: Filter) =>
  f === "All" ? featuredThemes : f === "Light" || f === "Dark" ? featuredThemes.filter((t) => t.type === f.toLowerCase()) : themesIn(f);

const Swatch: React.FC<{ theme: Theme; selected: boolean; onSelect: () => void }> = ({ theme, selected, onSelect }) => {
  const p = getPalette(theme);
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-label={theme.mood ? `${theme.name}. ${theme.mood}` : theme.name}
      tabIndex={selected ? 0 : -1}
      data-theme-option={theme.name}
      onClick={onSelect}
      className="group/theme block w-full rounded-2xl text-left outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      <div className={cn(
        "relative overflow-hidden rounded-xl p-2.5 shadow-sm ring-1 ring-black/10 transition duration-300 group-hover/theme:-translate-y-0.5 group-hover/theme:shadow-lg dark:ring-white/15",
        selected && "shadow-md ring-2 ring-blue-600 dark:ring-blue-500"
      )} style={{ background: p.gradient ?? p.bg }}>
        <ThemeDecor theme={theme} palette={p} thumb />
        <div className="relative px-3 py-3" style={{ background: p.surface, border: `1px solid ${p.border}`, borderRadius: 8 * Math.min(p.corners, 1.6), fontFamily: theme.fontFamily }}>
          <div className="truncate text-[19px] leading-tight" style={{ color: p.text, fontFamily: p.heading.font, fontWeight: p.heading.weight }}>Title</div>
          <div className="mt-1 text-xs" style={{ color: p.muted }}>Body & <span className="underline underline-offset-2" style={{ color: p.accent }}>link</span></div>
          <div className="mt-2.5 flex items-center gap-1.5">
            <span className="h-2 w-9 rounded-full" style={{ background: p.accent }} />
            <span className="h-2 w-5 rounded-full" style={{ background: p.accentSoft }} />
          </div>
        </div>
        {selected && (
          <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 28 }}
            className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-white shadow"><Check className="h-3 w-3" strokeWidth={3} /></motion.span>
        )}
      </div>
      <div className="px-1 pt-2">
        <div className="truncate text-[13px] font-medium text-foreground">{theme.name}</div>
        {theme.mood && <div className="truncate text-xs text-muted-foreground">{theme.mood}</div>}
      </div>
    </button>
  );
};

type Props = {
  selected: Theme;
  onSelect: (theme: Theme) => void;
  busy: "ai" | "outline" | null;
  error: string;
  slideCount: number;
  onGenerate: () => void;
  onOutline: () => void;
};

const ThemePicker = ({ selected, onSelect, busy, error, slideCount, onGenerate, onOutline }: Props) => {
  const plan = usePlan(), none = plan.left("generations") < 1, most = plan.limits.generations;
  const [filter, setFilter] = useState<Filter>(() => (classicThemes.some((t) => t.name === selected.name) ? "Classic" : "All"));
  const list = useMemo(() => pick(filter), [filter]);
  const grid = useRef<HTMLDivElement>(null);
  const shown = list.some((t) => t.name === selected.name);

  const move = (e: React.KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 2, ArrowUp: -2 }[e.key];
    if (!step) return;
    e.preventDefault();
    e.stopPropagation();
    const at = Math.max(0, list.findIndex((t) => t.name === selected.name));
    const next = list[Math.max(0, Math.min(list.length - 1, at + step))];
    onSelect(next);
    grid.current?.querySelector<HTMLElement>(`[data-theme-option="${CSS.escape(next.name)}"]`)?.focus();
  };

  return (
    <aside className="flex w-full shrink-0 flex-col border-t bg-background lg:h-full lg:w-[400px] lg:border-l lg:border-t-0">
      <div className="space-y-4 px-6 pb-4 pt-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">Pick a theme</h1>
            <p className="mt-1 text-sm text-muted-foreground">You can change it at any time later.</p>
          </div>
          <Button variant="outline" size="sm" className="gap-1.5" disabled={!!busy} onClick={() => {
            const others = list.filter((t) => t.name !== selected.name);
            onSelect(others[Math.floor(Math.random() * others.length)]);
          }}><Shuffle className="h-3.5 w-3.5" />Shuffle</Button>
        </div>
        <div className="-mx-1 flex flex-wrap gap-1.5 px-1" role="group" aria-label="Filter themes">
          {FILTERS.map((f) => (
            <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}
              className={cn("rounded-full border px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground", filter === f && "border-transparent bg-foreground text-background hover:text-background")}>{f}</button>
          ))}
        </div>
      </div>
      <div className="px-6 pb-6 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
        <div ref={grid} role="radiogroup" aria-label="Themes" onKeyDown={move} className="grid grid-cols-2 gap-x-4 gap-y-5 pt-1 sm:grid-cols-3 lg:grid-cols-2">
          {list.map((t, i) => (
            <motion.div key={t.name} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: Math.min(i * 0.025, 0.25) }}
              // Keep the group reachable by keyboard when the current theme is in another tab.
              ref={(n) => { if (n && i === 0 && !shown) n.querySelector("button")?.setAttribute("tabindex", "0"); }}>
              <Swatch theme={t} selected={t.name === selected.name} onSelect={() => { if (!busy) onSelect(t); }} />
            </motion.div>
          ))}
        </div>
      </div>
      <div className="sticky bottom-0 space-y-2.5 border-t bg-background px-6 py-4">
        {error && <p role="alert" className="flex gap-2 rounded-lg bg-red-500/10 px-3 py-2.5 text-sm text-red-700 dark:text-red-300"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{error}</p>}
        <Button className="h-11 w-full gap-2 rounded-xl bg-blue-600 text-[15px] font-semibold text-white shadow-lg shadow-blue-600/20 hover:bg-blue-700" disabled={!!busy || !slideCount} onClick={() => (none ? plan.upgrade(`${LIMIT_MESSAGE.generations} You can still start from your outline without AI.`) : onGenerate())}>
          {busy === "ai" ? <Loader2 className="h-4 w-4 animate-spin" /> : none ? <Lock className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
          {busy === "ai" ? "Starting…" : `Generate ${slideCount || ""} ${slideCount === 1 ? "slide" : "slides"} with AI`}
        </Button>
        {most !== null && <p className="text-center text-xs text-muted-foreground">{none ? "You have used all your AI presentations." : `${plan.left("generations")} of ${most} AI presentation${most === 1 ? "" : "s"} left.`}</p>}
        <Button variant={none ? "outline" : "ghost"} className="h-9 w-full gap-2 text-sm text-muted-foreground" disabled={!!busy || !slideCount} onClick={onOutline}>
          {busy === "outline" ? <Loader2 className="h-4 w-4 animate-spin" /> : <PencilLine className="h-4 w-4" />}
          Start from my outline without AI
        </Button>
      </div>
    </aside>
  );
};

export default ThemePicker;
