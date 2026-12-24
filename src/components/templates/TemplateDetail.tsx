"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertCircle, ArrowLeft, Check, ChevronLeft, ChevronRight, Heart, Loader2, Lock, Play, Sparkles } from "lucide-react";
import { createFromTemplate } from "@/actions/templates";
import { Button } from "@/components/ui/button";
import { SlideView } from "@/components/deck/SlideView";
import { ThemeDecor } from "@/components/deck/ThemeDecor";
import { Present } from "@/app/(protected)/presentation/[presentationId]/_components/studio/Present";
import { getPalette } from "@/lib/deck/palette";
import { featuredThemes, themeByName } from "@/lib/deck/themes";
import { templateById, templateDeck, TEMPLATES } from "@/lib/templates";
import { usePlan } from "@/components/plan/PlanProvider";
import { LIMIT_MESSAGE } from "@/lib/plan";
import { useSavedTemplates } from "@/store/useSavedTemplates";
import { cn } from "@/lib/utils";
import { TemplateCard } from "./TemplateCard";

export const TemplateDetail: React.FC<{ id: string }> = ({ id }) => {
  const plan = usePlan();
  const { canCreate } = plan;
  const premium = plan.can("personalise"), counted = plan.limits.created;
  const open = plan.canUseTemplate(id);
  const t = templateById(id)!;
  const deck = templateDeck(t);
  const router = useRouter();
  const [themeName, setThemeName] = useState(t.themes[0]);
  const [all, setAll] = useState(false);
  const [i, setI] = useState(0);
  const [topic, setTopic] = useState("");
  const [busy, setBusy] = useState<"plain" | "ai" | null>(null);
  const [error, setError] = useState("");
  const [playing, setPlaying] = useState(false);
  const saved = useSavedTemplates((s) => s.ids.includes(id));
  const toggle = useSavedTemplates((s) => s.toggle);
  const still = useReducedMotion();
  const theme = themeByName(themeName);
  const p = getPalette(theme);
  const go = useCallback((n: number) => setI((x) => (x + n + deck.length) % deck.length), [deck.length]);

  useEffect(() => { useSavedTemplates.persist.rehydrate(); }, []);
  useEffect(() => {
    if (playing) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest("input, textarea, select, [role=dialog]")) return;
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, playing]);

  const use = async (kind: "plain" | "ai") => {
    if (!open) { plan.upgrade(`“${t.name}” is a Premium template.`); return; }
    if (kind === "ai" && !premium) { plan.upgrade("Personalising a template with AI is part of Premium."); return; }
    if (!canCreate) { plan.upgrade(LIMIT_MESSAGE.created); return; }
    setBusy(kind);
    setError("");
    const res = await createFromTemplate(id, themeName, kind === "ai" ? topic : undefined).catch(() => null);
    if (res?.id) { router.push(`/presentation/${res.id}`); return; }
    setBusy(null);
    setError(res?.error ?? "Something went wrong. Please try again.");
  };

  const options = all ? featuredThemes.map((x) => x.name) : t.themes;
  const more = [...TEMPLATES.filter((x) => x.id !== id && x.category === t.category), ...TEMPLATES.filter((x) => x.category !== t.category && x.featured)].slice(0, 4);
  const arrow = "absolute top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-black opacity-0 shadow-lg transition hover:scale-105 focus-visible:opacity-100 group-hover/view:opacity-100 md:flex";
  return (
    <div className="space-y-12">
      <div>
        <Link href="/templates" className="mb-5 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition hover:text-foreground"><ArrowLeft className="h-4 w-4" />All templates</Link>
        <div className="grid items-start gap-8 xl:grid-cols-[minmax(0,1fr)_370px]">
          <div className="min-w-0">
            <div className="relative">
              <motion.div aria-hidden className="absolute inset-x-10 -bottom-2 top-10 rounded-full opacity-30 blur-[80px]" animate={{ backgroundColor: p.accent }} transition={{ duration: 0.7 }} />
              <div className="group/view relative aspect-video overflow-hidden rounded-2xl shadow-2xl shadow-black/25 ring-1 ring-black/10 dark:ring-white/10">
                <AnimatePresence initial={false}>
                  <motion.div key={`${themeName}-${i}`} className="absolute inset-0" initial={{ opacity: 0, scale: still ? 1 : 1.012 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }}><SlideView slide={deck[i]} theme={theme} /></motion.div>
                </AnimatePresence>
                <button type="button" aria-label="Previous slide" className={cn(arrow, "left-3")} onClick={() => go(-1)}><ChevronLeft className="h-5 w-5" /></button>
                <button type="button" aria-label="Next slide" className={cn(arrow, "right-3")} onClick={() => go(1)}><ChevronRight className="h-5 w-5" /></button>
                <span className="absolute bottom-3 left-3 rounded-full bg-black/55 px-2.5 py-1 text-xs tabular-nums text-white backdrop-blur">{i + 1} / {deck.length}</span>
                <button type="button" onClick={() => setPlaying(true)} className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-1.5 text-xs font-medium text-white backdrop-blur transition hover:bg-black/75"><Play className="h-3 w-3 fill-current" />Play</button>
              </div>
            </div>
            <div className="mt-5 grid grid-cols-3 gap-3 sm:grid-cols-5">
              {deck.map((s, k) => <button key={k} type="button" aria-label={`Slide ${k + 1}: ${s.slideName}`} aria-current={k === i} onClick={() => setI(k)} className={cn("overflow-hidden rounded-lg opacity-75 ring-1 ring-border transition hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500", k === i && "opacity-100 ring-2 ring-blue-600")}><SlideView slide={s} theme={theme} /></button>)}
            </div>
          </div>

          <aside className="space-y-6 xl:sticky xl:top-24">
            <div>
              <div className="flex items-start justify-between gap-3"><h1 className="text-balance text-2xl font-semibold tracking-tight">{t.name}</h1>
                <Button variant="outline" size="icon" className="shrink-0 rounded-xl" aria-pressed={saved} aria-label={saved ? "Remove from saved" : "Save template"} onClick={() => toggle(id)}><Heart className={cn("h-4 w-4", saved && "fill-rose-500 text-rose-500")} /></Button></div>
              <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{t.description}</p>
              <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm"><dt className="text-muted-foreground">Best for</dt><dd>{t.bestFor}</dd><dt className="text-muted-foreground">Includes</dt><dd>{deck.length} editable slides, speaker mode and downloads</dd></dl>
            </div>
            <div>
              <div className="mb-2.5 flex items-center justify-between"><h2 className="text-sm font-semibold">Style <span className="font-normal text-muted-foreground">{themeName}</span></h2><button type="button" onClick={() => setAll(!all)} className="text-xs font-medium text-blue-600 dark:text-blue-400">{all ? "Show suggested" : `All ${featuredThemes.length} styles`}</button></div>
              <div className={cn("grid grid-cols-4 gap-2 p-0.5", all && "max-h-60 overflow-y-auto pr-1")} role="radiogroup" aria-label="Style">
                {options.map((n) => { const th = themeByName(n); const c = getPalette(th); const on = n === themeName; return (
                  <button key={n} type="button" role="radio" aria-checked={on} aria-label={n} title={n} disabled={!!busy} onClick={() => setThemeName(n)} className={cn("relative h-14 overflow-hidden rounded-xl p-2 text-left ring-1 ring-black/10 transition hover:-translate-y-0.5 dark:ring-white/15", on && "ring-2 ring-blue-600 dark:ring-blue-500")} style={{ background: c.gradient ?? c.bg, color: c.text }}>
                    <ThemeDecor theme={th} palette={c} thumb /><span className="relative block text-sm leading-none" style={{ fontFamily: c.heading.font, fontWeight: c.heading.weight }}>Aa</span><span className="relative mt-2 block h-1.5 w-6 rounded-full" style={{ background: c.accent }} />{on && <Check className="absolute right-1.5 top-1.5 h-3.5 w-3.5" />}
                  </button>); })}
              </div>
            </div>
            <div className="space-y-3 rounded-2xl border bg-card p-4 shadow-sm">
              <Button className="h-11 w-full gap-2 rounded-xl bg-blue-600 text-[15px] font-semibold text-white hover:bg-blue-700" disabled={!!busy} onClick={() => use("plain")}>{busy === "plain" ? <Loader2 className="h-4 w-4 animate-spin" /> : !(open && canCreate) && <Lock className="h-4 w-4" />}{busy === "plain" ? "Opening…" : open ? "Use this template" : "Unlock with Premium"}</Button>
              <div className="flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />or let AI fill it in<span className="h-px flex-1 bg-border" /></div>
              <textarea rows={3} maxLength={1500} aria-label="Your topic" value={topic} disabled={!!busy || !premium} onChange={(e) => setTopic(e.target.value)} placeholder={!premium ? "Included in Premium" : "Your topic and any facts or numbers to include"} className="w-full resize-none rounded-xl border bg-background px-3 py-2.5 text-sm outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-blue-500" />
              <Button variant="outline" className="h-10 w-full gap-2 rounded-xl" disabled={!!busy || (premium && !topic.trim())} onClick={() => use("ai")}>{busy === "ai" ? <Loader2 className="h-4 w-4 animate-spin" /> : premium ? <Sparkles className="h-4 w-4 text-violet-500" /> : <Lock className="h-4 w-4" />}{busy === "ai" ? "Writing your slides…" : "Personalise with AI"}</Button>
              {open && counted !== null && <p className="text-sm text-muted-foreground">{canCreate ? `Using this counts as 1 of your ${counted} presentations. You have ${plan.left("created")} left.` : LIMIT_MESSAGE.created}</p>}
              {error && <p role="alert" className="flex gap-2 text-sm text-red-600 dark:text-red-400"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{error}</p>}
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">Names, quotes and numbers in templates are examples. Replace them with your own.</p>
          </aside>
        </div>
      </div>
      <section aria-labelledby="more-title"><h2 id="more-title" className="mb-4 text-lg font-semibold tracking-tight">You may also like</h2><div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{more.map((x) => <TemplateCard key={x.id} template={x} />)}</div></section>
      {playing && <Present slides={deck} start={i} theme={theme} onClose={() => setPlaying(false)} />}
    </div>
  );
};
