"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Heart, Search, X } from "lucide-react";
import { SlideView } from "@/components/deck/SlideView";
import { themeByName } from "@/lib/deck/themes";
import { CATEGORIES, searchTemplates, templateDeck, TEMPLATES, type Template } from "@/lib/templates";
import { usePlan } from "@/components/plan/PlanProvider";
import { useSavedTemplates } from "@/store/useSavedTemplates";
import { cn } from "@/lib/utils";
import { TemplateCard } from "./TemplateCard";

const Spotlight: React.FC<{ list: Template[] }> = ({ list }) => {
  const [i, setI] = useState(0);
  const [hold, setHold] = useState(false);
  const still = useReducedMotion();
  useEffect(() => {
    if (hold || still) return;
    const t = setInterval(() => setI((n) => (n + 1) % list.length), 6000);
    return () => clearInterval(t);
  }, [hold, still, list.length]);
  const t = list[i];
  const theme = themeByName(t.themes[0]);
  const deck = templateDeck(t);
  return (
    <section aria-label="Featured templates" onPointerEnter={() => setHold(true)} onPointerLeave={() => setHold(false)} onFocus={() => setHold(true)} onBlur={() => setHold(false)}
      className="relative overflow-hidden rounded-3xl bg-[#0b1024] text-white shadow-xl shadow-blue-950/20 ring-1 ring-white/10">
      <motion.div aria-hidden className="pointer-events-none absolute -right-24 -top-32 h-[520px] w-[680px] rounded-full opacity-45 blur-[120px]" animate={{ backgroundColor: theme.accentColor }} transition={{ duration: 1 }} />
      <div className="relative grid items-center gap-8 px-6 py-9 sm:px-10 lg:grid-cols-[minmax(0,.8fr)_minmax(0,1.2fr)] lg:py-11">
        <div className="min-w-0 lg:min-h-[260px]">
          <p className="text-sm text-white/65">Featured template</p>
          <AnimatePresence mode="wait">
            <motion.div key={t.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.3 }}>
              <h2 className="mt-2 text-balance text-3xl font-semibold tracking-tight sm:text-4xl">{t.name}</h2>
              <p className="mt-3 max-w-md text-[15px] leading-relaxed text-white/75">{t.description}</p>
              <Link href={`/templates/${t.id}`} className="mt-6 inline-flex h-11 items-center gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-[#0b1024] outline-none transition hover:bg-white/90 focus-visible:ring-2 focus-visible:ring-blue-400">View template<ArrowRight className="h-4 w-4" /></Link>
            </motion.div>
          </AnimatePresence>
          <div className="mt-7 flex gap-1.5">{list.map((x, k) => <button key={x.id} type="button" aria-label={`Show ${x.name}`} aria-current={k === i} onClick={() => setI(k)} className="py-2"><span className={cn("block h-1.5 w-1.5 rounded-full bg-white/35 transition-all duration-300", k === i && "w-7 bg-white")} /></button>)}</div>
        </div>
        <Link href={`/templates/${t.id}`} tabIndex={-1} aria-hidden className="relative block min-w-0 pb-[9%] pr-[8%]">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div key={t.id} initial={{ opacity: 0, x: still ? 0 : 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: still ? 0 : -30 }} transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }} className="relative">
              <SlideView slide={deck[0]} theme={theme} className="rounded-2xl shadow-2xl shadow-black/50 ring-1 ring-white/15" />
              <div className="absolute -bottom-[14%] -right-[8%] w-[46%]"><SlideView slide={deck[2]} theme={theme} className="rounded-xl shadow-2xl shadow-black/60 ring-1 ring-white/20" /></div>
            </motion.div>
          </AnimatePresence>
        </Link>
      </div>
    </section>
  );
};

type Filter = "All" | "Free" | "Saved" | Template["category"];

export const Marketplace: React.FC = () => {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<Filter>("All");
  const [mood, setMood] = useState<"any" | "light" | "dark">("any");
  const saved = useSavedTemplates((s) => s.ids);
  const { can, canUseTemplate } = usePlan();
  const premium = can("templates");
  const chips: Filter[] = ["All", ...(premium ? [] : ["Free" as const]), ...CATEGORIES, "Saved"];
  useEffect(() => { useSavedTemplates.persist.rehydrate(); }, []);

  const base = useMemo(() => searchTemplates(q).filter((t) => mood === "any" || themeByName(t.themes[0]).type === mood), [q, mood]);
  const inCat = (c: Filter) => (c === "All" ? base : c === "Free" ? base.filter((t) => canUseTemplate(t.id)) : c === "Saved" ? base.filter((t) => saved.includes(t.id)) : base.filter((t) => t.category === c));
  const shown = inCat(cat);
  const browsing = !q.trim() && cat === "All" && mood === "any";
  const grid = "grid grid-cols-1 gap-x-5 gap-y-7 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4";

  return (
    <div className="space-y-9">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Templates</h1>
        <p className="mt-1.5 text-muted-foreground">Finished designs with real structure. Make one yours in a minute.</p>
      </div>
      {browsing && <Spotlight list={TEMPLATES.filter((t) => t.featured)} />}

      <div className="sticky top-16 z-10 -mx-4 space-y-3 border-b bg-background/95 px-4 py-3.5 backdrop-blur-xl lg:-mx-8 lg:px-8">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex h-11 min-w-56 flex-1 items-center gap-3 rounded-xl border bg-background px-4 focus-within:ring-2 focus-within:ring-blue-500"><Search className="h-4 w-4 text-muted-foreground" />
            <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search templates" placeholder="Search by topic, for example pitch, lesson or wedding" className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
            {q && <button type="button" aria-label="Clear search" onClick={() => setQ("")}><X className="h-4 w-4 text-muted-foreground" /></button>}</label>
          <select aria-label="Style" value={mood} onChange={(e) => setMood(e.target.value as typeof mood)} className="h-11 rounded-xl border bg-background px-3.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-blue-500"><option value="any">Any style</option><option value="light">Light</option><option value="dark">Dark</option></select>
        </div>
        <div className="flex gap-1.5 overflow-x-auto [scrollbar-width:none]" role="group" aria-label="Categories">
          {chips.map((c) => (
            <button key={c} type="button" aria-pressed={cat === c} onClick={() => setCat(c)} className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[13px] font-medium text-muted-foreground transition hover:border-foreground/40 hover:text-foreground", cat === c && "border-transparent bg-foreground text-background hover:text-background")}>
              {c === "Saved" && <Heart className="h-3.5 w-3.5" />}{c}<span className="opacity-55">{inCat(c).length}</span></button>
          ))}
        </div>
      </div>

      {browsing && !premium && (
        <section aria-label="Free templates"><h2 className="mb-4 text-lg font-semibold tracking-tight">Included in your free plan</h2>
          <div className={grid}>{inCat("Free").map((t) => <TemplateCard key={t.id} template={t} />)}</div></section>
      )}
      {browsing ? CATEGORIES.map((c) => (
        <section key={c} aria-label={c}>
          <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-semibold tracking-tight">{c}</h2>
            {inCat(c).length > 3 && <button type="button" onClick={() => { setCat(c); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="text-sm font-medium text-blue-600 dark:text-blue-400">See all {inCat(c).length}</button>}</div>
          <div className={grid}>{inCat(c).slice(0, 4).map((t, i) => <TemplateCard key={t.id} template={t} className={i === 3 ? "lg:hidden 2xl:block" : undefined} />)}</div>
        </section>
      )) : shown.length ? (
        <div className={grid}>{shown.map((t) => <motion.div key={t.id} layout="position" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}><TemplateCard template={t} /></motion.div>)}</div>
      ) : (
        <div className="rounded-3xl border border-dashed py-20 text-center"><p className="font-medium">{cat === "Saved" && !q ? "No saved templates yet" : "No templates match"}</p><p className="mt-1 text-sm text-muted-foreground">{cat === "Saved" && !q ? "Tap the heart on a template to keep it here." : "Try another word or category."}</p>
          <button type="button" className="mt-3 text-sm font-medium text-blue-600 dark:text-blue-400" onClick={() => { setQ(""); setCat("All"); setMood("any"); }}>Show all templates</button></div>
      )}
    </div>
  );
};
