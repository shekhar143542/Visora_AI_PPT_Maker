"use client";

import React, { useMemo, useState } from "react";
import { BarChart3, ImagePlus, Search, Type, Video } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { SlideView } from "@/components/deck/SlideView";
import { BLOCKS, placeBlock } from "@/lib/deck/blocks";
import { blankSlide, makeText } from "@/lib/deck/layouts";
import type { ChartKind } from "@/lib/deck/types";
import type { Theme } from "@/lib/types";
import { useDeckStore } from "@/store/useDeckStore";
import { CHART_TYPES } from "./ChartDialog";

/** Everything that can go on a slide, searchable. Opens with "/". */
export const InsertPalette: React.FC<{
  open: boolean; theme: Theme; onClose: () => void; onImage: () => void; onVideo: () => void; onChart: (t: { kind: ChartKind; stacked?: boolean; smooth?: boolean }) => void;
}> = ({ open, theme, onClose, onImage, onVideo, onChart }) => {
  const [q, setQ] = useState("");
  const previews = useMemo(() => (open ? BLOCKS.map((b) => ({ b, slide: { ...blankSlide(), elements: placeBlock(b, blankSlide()).map((e) => ({ ...e, y: e.y })) } })) : []), [open]);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const hit = (...t: string[]) => words.every((w) => t.join(" ").toLowerCase().includes(w));
  const close = () => { setQ(""); onClose(); };
  const then = (fn: () => void) => () => { close(); setTimeout(fn, 0); };

  const quick = [
    { label: "Text", words: "paragraph write", icon: Type, run: () => { const s = useDeckStore.getState(); const el = makeText([240, 280, 800, 120], "", { size: 24, placeholder: "Start typing" }); s.addElements([el]); s.setEditing(el.id); } },
    { label: "Image", words: "picture photo upload ai", icon: ImagePlus, run: onImage },
    { label: "Video", words: "youtube vimeo loom embed", icon: Video, run: onVideo },
    ...CHART_TYPES.map((t) => ({ label: `${t.label} chart`, words: "graph data excel", icon: t.icon ?? BarChart3, run: () => onChart(t) })),
  ].filter((x) => hit(x.label, x.words));
  const blocks = previews.filter(({ b }) => hit(b.label, b.group, b.words));
  const groups = [...new Set(blocks.map(({ b }) => b.group))];
  const add = (id: string) => then(() => {
    const s = useDeckStore.getState();
    s.addElements(placeBlock(BLOCKS.find((b) => b.id === id)!, s.slides[s.current]));
  });

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) close(); }}>
      <DialogContent className="flex max-h-[84vh] max-w-3xl flex-col gap-0 overflow-hidden p-0" onKeyDown={(e) => {
        if (e.key !== "Escape") e.stopPropagation();
        if (e.key === "Enter" && e.target instanceof HTMLInputElement) (quick.length && words.length ? then(quick[0].run) : blocks.length ? add(blocks[0].b.id) : () => {})();
      }}>
        <DialogTitle className="sr-only">Insert</DialogTitle>
        <div className="flex items-center gap-3 border-b px-5 py-4 pr-12">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search blocks, charts, media…" aria-label="Search things to insert" className="w-full bg-transparent text-base outline-none placeholder:text-muted-foreground" />
        </div>
        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-5">
          {groups.map((g) => (
            <section key={g}>
              <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{g}</h3>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {blocks.filter(({ b }) => b.group === g).map(({ b, slide }) => (
                  <button key={b.id} type="button" onClick={add(b.id)} className="group/ins rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
                    <SlideView slide={slide} theme={theme} className="rounded-lg ring-1 ring-border transition group-hover/ins:-translate-y-0.5 group-hover/ins:shadow-md group-hover/ins:ring-2 group-hover/ins:ring-blue-500" />
                    <span className="mt-1.5 block text-xs">{b.label}</span>
                  </button>
                ))}
              </div>
            </section>
          ))}
          {quick.length > 0 && (
            <section>
              <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Media and charts</h3>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {quick.map((x) => <button key={x.label} type="button" onClick={then(x.run)} className="flex items-center gap-2 rounded-lg border px-3 py-2.5 text-left text-xs hover:bg-accent"><x.icon className="h-4 w-4 shrink-0" />{x.label}</button>)}
              </div>
            </section>
          )}
          {!groups.length && !quick.length && <p className="py-10 text-center text-sm text-muted-foreground">Nothing matches “{q}”.</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
};
