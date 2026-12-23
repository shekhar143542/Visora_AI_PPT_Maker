"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { generateLayouts } from "@/actions/chatgpt";
import { getProjectById, saveDeck, updateTheme } from "@/actions/project";
import { SlideView } from "@/components/deck/SlideView";
import { getPalette } from "@/lib/deck/palette";
import { buildPreview, outlineDeck, paintPreview, previewSpecs } from "@/lib/deck/preview";
import { featuredThemes } from "@/lib/deck/themes";
import type { Theme } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useSlideStore } from "@/store/useSlideStore";
import ThemePicker from "./ThemePicker";

const STAGES = ["Reading your outline", "Writing each slide", "Choosing layouts", "Creating images", "Putting it all together"];

const Generating: React.FC<{ theme: Theme }> = ({ theme }) => {
  const p = getPalette(theme);
  const [stage, setStage] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setStage((s) => Math.min(s + 1, STAGES.length - 1)), 9000);
    return () => clearInterval(t);
  }, []);
  return (
    <motion.div role="status" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-10 flex items-center justify-center rounded-2xl backdrop-blur-md" style={{ background: `${p.bg}cc`, color: p.text }}>
      <div className="px-6 text-center">
        <Loader2 className="mx-auto h-8 w-8 animate-spin" style={{ color: p.accent }} />
        <AnimatePresence mode="wait">
          <motion.p key={stage} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="mt-4 text-lg font-semibold">{STAGES[stage]}…</motion.p>
        </AnimatePresence>
        <p className="mt-1 text-sm" style={{ color: p.muted }}>This can take a minute or two. Please keep this page open.</p>
      </div>
    </motion.div>
  );
};

/** The page itself, separate from loading and saving. */
export const ThemeStudio: React.FC<{
  title: string; outlines: string[]; theme: Theme; onTheme: (t: Theme) => void; onBack: () => void;
  busy: "ai" | "outline" | null; error: string; onGenerate: () => void; onOutline: () => void;
}> = ({ title, outlines, theme, onTheme, onBack, busy, error, onGenerate, onOutline }) => {
  const base = useMemo(() => buildPreview(previewSpecs(title, outlines)), [title, outlines]);
  const slides = useMemo(() => paintPreview(base, theme), [base, theme]);
  const [index, setIndex] = useState(0);
  const still = useReducedMotion();
  const p = getPalette(theme);
  const go = useCallback((n: number) => setIndex((i) => (i + n + base.length) % base.length), [base.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest("input, textarea, [role=radiogroup]")) return;
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  const arrow = "absolute top-1/2 z-[5] hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-black shadow-lg transition hover:scale-105 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 md:flex md:opacity-0 md:group-hover/stage:opacity-100";
  return (
    <div className="flex h-screen flex-col overflow-y-auto bg-background text-foreground lg:flex-row lg:overflow-hidden">
      <main className="relative flex min-w-0 flex-1 flex-col lg:min-h-0">
        {/* Soft light from the theme's own colours */}
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden bg-muted/40">
          <motion.div className="absolute -left-1/4 -top-1/3 h-[90%] w-[80%] rounded-full opacity-25 blur-[120px]" initial={false} animate={{ backgroundColor: p.accent }} transition={{ duration: 0.8 }} />
          <motion.div className="absolute -bottom-1/3 -right-1/4 h-[80%] w-[70%] rounded-full opacity-30 blur-[120px]" initial={false} animate={{ backgroundColor: p.accentSoft }} transition={{ duration: 0.8 }} />
        </div>

        <header className="relative flex items-center gap-3 px-5 py-4 lg:px-8">
          <button type="button" onClick={onBack} disabled={!!busy} aria-label="Back" title="Back" className="rounded-lg p-2 transition hover:bg-foreground/10 disabled:opacity-40"><ArrowLeft className="h-4 w-4" /></button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{title}</p>
            <p className="text-xs text-muted-foreground">Preview with sample content</p>
          </div>
          <ol className="hidden items-center gap-2 text-xs text-muted-foreground md:flex" aria-label="Progress">
            {["Outline", "Theme", "Slides"].map((s, i) => (
              <li key={s} aria-current={i === 1 ? "step" : undefined} className="flex items-center gap-2">
                {i > 0 && <span className="h-px w-5 bg-border" />}
                <span className={cn("flex h-5 w-5 items-center justify-center rounded-full border text-[11px]", i === 0 && "border-transparent bg-foreground/15", i === 1 && "border-transparent bg-blue-600 text-white")}>{i + 1}</span>
                <span className={cn(i === 1 && "font-medium text-foreground")}>{s}</span>
              </li>
            ))}
          </ol>
        </header>

        <div className="relative flex min-h-0 flex-1 items-center justify-center px-5 lg:px-10">
          {/* As large as fits, by width and by height */}
          <div className="group/stage relative w-full" style={{ maxWidth: "min(1120px, calc((100vh - 250px) * 16 / 9))" }}>
            <div className="relative aspect-video overflow-hidden rounded-2xl shadow-[0_30px_80px_-20px_rgba(0,0,0,.45)] ring-1 ring-black/10 dark:ring-white/10">
              <AnimatePresence initial={false}>
                <motion.div key={`${theme.name}-${index}`} className="absolute inset-0"
                  initial={{ opacity: 0, scale: still ? 1 : 1.015 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}>
                  <SlideView slide={slides[index]} theme={theme} />
                </motion.div>
              </AnimatePresence>
            </div>
            <AnimatePresence>{busy === "ai" && <Generating theme={theme} />}</AnimatePresence>
            {!busy && <>
              <button type="button" aria-label="Previous sample slide" className={cn(arrow, "left-3")} onClick={() => go(-1)}><ChevronLeft className="h-5 w-5" /></button>
              <button type="button" aria-label="Next sample slide" className={cn(arrow, "right-3")} onClick={() => go(1)}><ChevronRight className="h-5 w-5" /></button>
            </>}
          </div>
        </div>

        <div className="relative flex shrink-0 justify-start gap-3 overflow-x-auto px-5 py-5 sm:justify-center lg:px-8">
          {slides.map((s, i) => (
            <button key={s.id} type="button" aria-label={`Sample slide ${i + 1}: ${s.slideName}`} aria-current={i === index} onClick={() => setIndex(i)}
              className={cn("w-28 shrink-0 overflow-hidden rounded-lg opacity-70 shadow ring-1 ring-black/10 transition duration-300 hover:-translate-y-0.5 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:ring-white/15 xl:w-32", i === index && "opacity-100 ring-2 ring-blue-600 dark:ring-blue-500")}>
              <SlideView slide={s} theme={theme} />
            </button>
          ))}
        </div>
      </main>
      <ThemePicker selected={theme} onSelect={onTheme} busy={busy} error={error} slideCount={outlines.length} onGenerate={onGenerate} onOutline={onOutline} />
    </div>
  );
};

const ThemePreview = () => {
  const { presentationId: id } = useParams<{ presentationId: string }>();
  const router = useRouter();
  const setCurrentTheme = useSlideStore((s) => s.setCurrentTheme);
  const [project, setProject] = useState<{ title: string; outlines: string[] } | null>(null);
  const [theme, setTheme] = useState<Theme>(featuredThemes[0]);
  const [busy, setBusy] = useState<"ai" | "outline" | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    (async () => {
      // Always ask the database: the copy kept in the browser may belong to another presentation.
      const res = await getProjectById(id).catch(() => null);
      if (!live) return;
      if (!res?.data) {
        toast.error("This presentation could not be opened");
        router.replace("/dashboard");
      } else if (Array.isArray(res.data.slides) && res.data.slides.length) {
        router.replace(`/presentation/${id}`);
      } else setProject({ title: res.data.title, outlines: res.data.outlines });
    })();
    return () => { live = false; };
  }, [id, router]);

  const choose = (t: Theme) => {
    setTheme(t);
    setCurrentTheme(t);
  };
  const run = async (kind: "ai" | "outline", job: () => Promise<{ status: number; error?: string }>) => {
    setBusy(kind);
    setError("");
    const res = await job().catch(() => null);
    if (res?.status === 200) {
      router.push(`/presentation/${id}`);
      return; // Stay busy until the editor opens.
    }
    setError(res?.error || "Something went wrong. Please try again.");
    setBusy(null);
  };

  if (!project) {
    return <div className="flex h-screen items-center justify-center"><Loader2 size={36} className="animate-spin text-muted-foreground" aria-label="Loading themes" /></div>;
  }
  return (
    <ThemeStudio
      title={project.title} outlines={project.outlines} theme={theme} onTheme={choose} onBack={() => router.push("/create-page")} busy={busy} error={error}
      onGenerate={() => run("ai", async () => {
        const res = await generateLayouts(id, theme.name);
        return { status: res.status, error: "error" in res ? res.error : undefined };
      })}
      onOutline={() => run("outline", async () => {
        const themed = await updateTheme(id, theme.name);
        if (themed.status !== 200) return themed;
        return saveDeck(id, JSON.parse(JSON.stringify(outlineDeck(project.title, project.outlines))));
      })}
    />
  );
};

export default ThemePreview;
