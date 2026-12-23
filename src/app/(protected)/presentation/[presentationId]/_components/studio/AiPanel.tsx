"use client";

import React, { useState } from "react";
import { Loader2, Sparkles, WandSparkles } from "lucide-react";
import { toast } from "sonner";
import { aiEditSlide, aiNewSlide, aiRewriteTexts } from "@/actions/slide-ai";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { buildSlide } from "@/lib/deck/layouts";
import { readSpec, rebuild } from "@/lib/deck/relayout";
import { fitSize, isEmptyText, markdownToParas, plainText, textHeight } from "@/lib/deck/text";
import { hasText, type DeckElement, type DeckSlide } from "@/lib/deck/types";
import { usePlan } from "@/components/plan/PlanProvider";
import { FREE } from "@/lib/plan";
import { useDeckStore } from "@/store/useDeckStore";
import { cn } from "@/lib/utils";

const QUICK = [
  ["Improve writing", "Improve the writing: clearer, stronger and more natural."], ["Fix grammar", "Fix spelling and grammar only."],
  ["Shorter", "Make every text noticeably shorter."], ["More detail", "Add a little more explanation to the longer texts, without new facts."],
  ["Simpler words", "Use simple words that anyone can understand."], ["More formal", "Use a formal, professional tone."],
  ["More persuasive", "Make it more persuasive and energetic."],
];
const LANGS = ["English", "Hindi", "Telugu", "Tamil", "Kannada", "Spanish", "French", "German", "Portuguese", "Arabic", "Japanese", "Chinese"];

type Slot = { id: string; cell?: [number, number]; text: string };

/** Every piece of wording on the slide, or only in the selected objects. */
const slotsOf = (els: DeckElement[]): Slot[] => els.flatMap((e): Slot[] => {
  if (hasText(e)) return isEmptyText(e.paras) || !/[\p{L}]/u.test(plainText(e.paras)) ? [] : [{ id: e.id, text: e.paras.map((p) => p.map((r) => (r.b && !e.bold && r.t.trim() ? `**${r.t}**` : r.t)).join("")).join("\n") }];
  if (e.type === "table") return e.cells.flatMap((r, i) => r.flatMap((t, k) => (/[\p{L}]/u.test(t) ? [{ id: e.id, cell: [i, k] as [number, number], text: t }] : [])));
  return [];
});

const applyTexts = (slide: DeckSlide, slots: Slot[], texts: string[]): DeckSlide => ({
  ...slide,
  elements: slide.elements.map((e): DeckElement => {
    const mine = slots.map((s, i) => ({ s, t: texts[i] })).filter(({ s }) => s.id === e.id);
    if (!mine.length) return e;
    if (e.type === "table") {
      const cells = e.cells.map((r) => [...r]);
      mine.forEach(({ s, t }) => { cells[s.cell![0]][s.cell![1]] = t; });
      return { ...e, cells };
    }
    if (!hasText(e)) return e;
    const paras = markdownToParas(mine[0].t);
    const plain = plainText(paras);
    const w = e.w - (e.list && e.list !== "none" ? e.size * 1.5 : 0) - (e.type === "shape" ? 24 : 0);
    // Longer wording must still fit its box.
    const size = textHeight(plain, e.size, w, e.lineHeight, e.bold) > e.h + 4 ? fitSize(plain, w, e.h, e.size, Math.min(e.size, 11), e.lineHeight, e.bold) : e.size;
    return { ...e, paras, size };
  }),
});

export const AiPanel: React.FC<{ title: string }> = ({ title }) => {
  const [open, setOpen] = useState(false);
  const plan = usePlan();
  const none = plan.left("aiEdits") < 1;
  const [tab, setTab] = useState<"edit" | "new">("edit");
  const [ask, setAsk] = useState("");
  const [idea, setIdea] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const count = useDeckStore((s) => s.selected.length);

  const run = async (label: string, job: () => Promise<string | undefined>) => {
    setBusy(label);
    setError("");
    const problem = await job().catch(() => "Something went wrong. Please try again.");
    setBusy("");
    if (!plan.premium) plan.reload();
    if (problem) setError(problem);
    else {
      setOpen(false);
      setAsk("");
      setIdea("");
      toast.success("Done", { action: { label: "Undo", onClick: () => useDeckStore.getState().undo() } });
    }
  };
  /** The user may have moved on while the AI was working, so find the slide by id. */
  const put = (id: string, make: (now: DeckSlide) => DeckSlide): string | undefined => {
    const s = useDeckStore.getState();
    const i = s.slides.findIndex((x) => x.id === id);
    if (i < 0) return "This slide was deleted in the meantime.";
    s.replaceSlide(i, make(s.slides[i]));
  };

  const words = (label: string, instruction: string) => run(label, async () => {
    const s = useDeckStore.getState();
    const slide = s.slides[s.current];
    const slots = slotsOf(s.selected.length ? slide.elements.filter((e) => s.selected.includes(e.id)) : slide.elements);
    if (!slots.length) return "There is no text here to change.";
    const res = await aiRewriteTexts(slots.map((x) => x.text), instruction);
    if (!res.data) return res.error;
    return put(slide.id, (now) => applyTexts(now, slots, res.data!));
  });
  const redo = () => run("ask", async () => {
    const s = useDeckStore.getState();
    if (s.selected.length) {
      const slide = s.slides[s.current];
      const slots = slotsOf(slide.elements.filter((e) => s.selected.includes(e.id)));
      if (!slots.length) return "Select something with text, or click an empty area to edit the whole slide.";
      const res = await aiRewriteTexts(slots.map((x) => x.text), ask);
      return res.data ? put(slide.id, (now) => applyTexts(now, slots, res.data!)) : res.error;
    }
    const slide = s.slides[s.current];
    const { spec, kept } = readSpec(slide);
    const res = await aiEditSlide({ ...spec, layout: slide.type as typeof spec.layout }, ask, title);
    if (!res.data) return res.error;
    return put(slide.id, (now) => rebuild(now, { ...res.data!, image: spec.image, imagePrompt: res.data!.imagePrompt ?? spec.imagePrompt }, kept));
  });
  const create = () => run("new", async () => {
    const s = useDeckStore.getState();
    const after = s.slides[s.current]?.id;
    const res = await aiNewSlide(idea, title, s.slides.map((x) => x.slideName));
    if (!res.data) return res.error;
    const now = useDeckStore.getState();
    const at = now.slides.findIndex((x) => x.id === after);
    now.insertSlide(buildSlide(res.data), at < 0 ? now.slides.length : at + 1);
  });

  const box = "w-full resize-none rounded-lg border bg-background px-3 py-2.5 text-sm outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-blue-500";
  return (
    <Popover open={open} onOpenChange={(o) => { if (!busy) { setOpen(o); setError(""); } }}>
      <PopoverTrigger asChild>
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md bg-gradient-to-r from-violet-600 to-blue-600 px-3 text-xs font-semibold text-white shadow-sm transition hover:brightness-110">
          <Sparkles className="h-3.5 w-3.5" />Ask AI
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[340px] p-4" onKeyDown={(e) => { if (e.key !== "Escape") e.stopPropagation(); }}>
        <div className="mb-3 grid grid-cols-2 rounded-lg bg-muted p-1 text-sm">
          {([["edit", "Edit slide"], ["new", "New slide"]] as const).map(([k, l]) => <button key={k} type="button" disabled={!!busy} aria-pressed={tab === k} onClick={() => { setTab(k); setError(""); }} className={cn("rounded-md py-1.5", tab === k && "bg-background font-medium shadow-sm")}>{l}</button>)}
        </div>
        {tab === "edit" ? (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">{count ? `Changes the ${count === 1 ? "selected object" : `${count} selected objects`}.` : "Changes the whole slide. Select an object to change only that."}</p>
            <div className="flex flex-wrap gap-1.5">
              {QUICK.map(([l, i]) => <button key={l} type="button" disabled={!!busy || none} onClick={() => words(l, i)} className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs hover:bg-accent disabled:opacity-50">{busy === l && <Loader2 className="h-3 w-3 animate-spin" />}{l}</button>)}
              <select aria-label="Translate to" disabled={!!busy || none} value="" onChange={(e) => words("tr", `Translate every text to ${e.target.value}.`)} className="rounded-full border bg-background px-2 py-1 text-xs">
                <option value="">{busy === "tr" ? "Translating…" : "Translate to…"}</option>{LANGS.map((l) => <option key={l}>{l}</option>)}
              </select>
            </div>
            <textarea rows={3} aria-label="Tell the AI what to change" className={box} placeholder={count ? "e.g. Make it sound more friendly" : "e.g. Turn this into a timeline with four steps"} value={ask} disabled={!!busy} onChange={(e) => setAsk(e.target.value)} />
            <Button className="w-full gap-2" disabled={!ask.trim() || !!busy || none} onClick={redo}>{busy === "ask" ? <Loader2 className="h-4 w-4 animate-spin" /> : <WandSparkles className="h-4 w-4" />}{busy === "ask" ? "Working…" : "Apply"}</Button>
          </div>
        ) : (
          <div className="space-y-3">
            <textarea rows={6} aria-label="Describe the new slide" className={box} placeholder={"Describe the slide, or paste your own data. For example:\n\nSales by region: North 120, South 95, East 143, West 88"} value={idea} disabled={!!busy} onChange={(e) => setIdea(e.target.value)} />
            <Button className="w-full gap-2" disabled={!idea.trim() || !!busy || none} onClick={create}>{busy === "new" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}{busy === "new" ? "Creating your slide…" : "Create slide"}</Button>
          </div>
        )}
        {!plan.premium && (
          <p className="mt-3 border-t pt-3 text-xs text-muted-foreground">{none ? "You have used all your free AI edits." : `${plan.left("aiEdits")} of ${FREE.aiEdits} free AI edits left.`}{" "}
            <button type="button" className="font-medium text-blue-600 dark:text-blue-400" onClick={() => { setOpen(false); plan.upgrade(); }}>See Premium</button></p>
        )}
        {error && <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>}
      </PopoverContent>
    </Popover>
  );
};
