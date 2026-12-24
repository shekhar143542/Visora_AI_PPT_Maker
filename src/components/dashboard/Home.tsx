"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowRight, FilePlus2, LayoutTemplate, PenLine, Sparkles, Upload } from "lucide-react";
import ImportModal from "@/components/import/ImportModal";
import Projects from "@/components/global/projects";
import { slideCount, type ProjectItem } from "@/components/global/project-card";
import { TemplateCard } from "@/components/templates/TemplateCard";
import { usePlan } from "@/components/plan/PlanProvider";
import { UsageCard } from "@/components/plan/UsageCard";
import { isFreeTemplate, LIMIT_MESSAGE } from "@/lib/plan";
import { TEMPLATES } from "@/lib/templates";
import useCreativeAIStore from "@/store/useCreativeAIStore";
import usePromptStore from "@/store/usePromptStore";

const FREE_COUNT = TEMPLATES.filter((t) => isFreeTemplate(t.id)).length;
const IDEAS = ["Pitch deck for a food delivery startup", "Lesson about the solar system for grade 6", "Quarterly sales review", "Marketing plan for a new café"];

export const Home: React.FC<{ name: string; projects: ProjectItem[] }> = ({ name, projects }) => {
  const plan = usePlan();
  const { canCreate } = plan;
  const router = useRouter();
  const [idea, setIdea] = useState("");
  const setPage = usePromptStore((s) => s.setPage);
  const slides = projects.reduce((n, p) => n + slideCount(p), 0);

  const start = (page: "creative-ai" | "create-scratch", prompt?: string) => {
    if (!canCreate) { plan.upgrade(LIMIT_MESSAGE.created); return; }
    if (prompt) {
      const ai = useCreativeAIStore.getState();
      ai.resetOutlines();
      ai.setCurrentAiPrompt(prompt);
    }
    setPage(page);
    router.push("/create-page");
  };
  const tile = "group/act flex w-full items-center gap-3.5 rounded-2xl border bg-card p-4 text-left shadow-sm outline-none transition duration-300 hover:-translate-y-0.5 hover:border-foreground/20 hover:shadow-lg focus-visible:ring-2 focus-visible:ring-blue-500 disabled:pointer-events-none disabled:opacity-50";
  const tileBody = (Icon: typeof Sparkles, tint: string, title: string, text: string) => (
    <>
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tint}`}><Icon className="h-5 w-5" /></span>
      <span className="min-w-0"><span className="block text-sm font-semibold">{title}</span><span className="block truncate text-xs text-muted-foreground">{text}</span></span>
      <ArrowRight className="ml-auto h-4 w-4 shrink-0 -translate-x-1 text-muted-foreground opacity-0 transition group-hover/act:translate-x-0 group-hover/act:opacity-100" />
    </>
  );

  return (
    <div className="space-y-10">
      <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="relative overflow-hidden rounded-3xl bg-[#0b1024] px-6 py-9 text-white shadow-xl shadow-blue-950/20 ring-1 ring-white/10 sm:px-10 sm:py-12">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="absolute -right-24 -top-40 h-[420px] w-[520px] rounded-full bg-violet-600/45 blur-[110px]" />
          <div className="absolute -bottom-48 left-1/4 h-[360px] w-[560px] rounded-full bg-blue-600/45 blur-[110px]" />
          <div className="absolute inset-0 opacity-[.13] [background-image:linear-gradient(to_right,#fff_1px,transparent_1px),linear-gradient(to_bottom,#fff_1px,transparent_1px)] [background-size:44px_44px] [mask-image:radial-gradient(ellipse_at_top_right,#000,transparent_65%)]" />
        </div>
        <div className="relative max-w-3xl">
          <p className="text-sm text-white/65">Welcome back, {name}</p>
          <h1 className="mt-1.5 text-balance text-3xl font-semibold tracking-tight sm:text-4xl">What will you present next?</h1>
          <form className="mt-6 flex flex-col gap-2 rounded-2xl bg-white/10 p-2 ring-1 ring-white/20 backdrop-blur-xl transition focus-within:bg-white/[.14] focus-within:ring-white/45 sm:flex-row" onSubmit={(e) => { e.preventDefault(); if (idea.trim()) start("creative-ai", idea.trim()); }}>
            <input value={idea} onChange={(e) => setIdea(e.target.value)} maxLength={600} aria-label="Describe your presentation" placeholder="Describe your presentation, and AI will draft it" className="h-11 w-full min-w-0 shrink-0 bg-transparent sm:w-auto sm:flex-1 sm:shrink px-3 text-[15px] text-white outline-none placeholder:text-white/50" />
            <button type="submit" disabled={!idea.trim()} className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-[#0b1024] transition hover:bg-white/90 disabled:opacity-60"><Sparkles className="h-4 w-4" />Create outline</button>
          </form>
          <div className="mt-4 flex flex-wrap gap-2">{IDEAS.map((i) => <button key={i} type="button" onClick={() => setIdea(i)} className="rounded-full border border-white/20 px-3 py-1.5 text-xs text-white/75 transition hover:border-white/45 hover:text-white">{i}</button>)}</div>
        </div>
      </motion.section>

      <UsageCard />

      <section aria-label="Quick start" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <button type="button" className={tile} onClick={() => start("creative-ai")}>{tileBody(Sparkles, "bg-violet-500/15 text-violet-600 dark:text-violet-400", "Generate with AI", "From an idea to slides")}</button>
        <Link href="/templates" className={tile}>{tileBody(LayoutTemplate, "bg-blue-500/15 text-blue-600 dark:text-blue-400", "Use a template", plan.can("templates") ? `${TEMPLATES.length} ready-made designs` : `${FREE_COUNT} free, ${TEMPLATES.length} in Premium`)}</Link>
        <button type="button" className={tile} onClick={() => start("create-scratch")}>{tileBody(PenLine, "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400", "Write your outline", "You set the structure")}</button>
        <ImportModal><button type="button" className={tile}>{tileBody(Upload, "bg-amber-500/15 text-amber-600 dark:text-amber-400", "Import a file", "PowerPoint or PDF")}</button></ImportModal>
      </section>

      <section aria-labelledby="tpl-title">
        <div className="mb-4 flex items-end justify-between"><h2 id="tpl-title" className="text-lg font-semibold tracking-tight">Start from a template</h2>
          <Link href="/templates" className="group/all inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 dark:text-blue-400">Browse all<ArrowRight className="h-4 w-4 transition group-hover/all:translate-x-0.5" /></Link></div>
        <div className="-mx-4 flex snap-x gap-5 overflow-x-auto px-4 pb-3 pt-1.5 [scrollbar-width:none] lg:mx-0 lg:grid lg:grid-cols-4 lg:overflow-visible lg:px-0 lg:pb-0">
          {(plan.can("templates") ? TEMPLATES.filter((t) => t.featured) : TEMPLATES.filter((t) => isFreeTemplate(t.id))).slice(0, 4).map((t) => <TemplateCard key={t.id} template={t} className="w-64 shrink-0 snap-start lg:w-auto" />)}
        </div>
      </section>

      {projects.length ? <><Projects projects={projects} /><p className="pb-2 text-center text-xs text-muted-foreground">{projects.length} {projects.length === 1 ? "presentation" : "presentations"}, {slides} slides</p></> : (
        <section className="rounded-3xl border border-dashed px-6 py-16 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400"><FilePlus2 className="h-6 w-6" /></span>
          <h2 className="mt-4 text-lg font-semibold">Your presentations will appear here</h2><p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">Describe an idea above, or pick a template to begin with a finished design.</p>
        </section>
      )}
    </div>
  );
};
