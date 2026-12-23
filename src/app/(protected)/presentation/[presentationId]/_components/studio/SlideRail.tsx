"use client";

import React, { useEffect, useRef, useState } from "react";
import { Reorder } from "framer-motion";
import { Copy, EyeOff, Eye, Plus, Trash2 } from "lucide-react";
import type { Theme } from "@/lib/types";
import { SlideView } from "@/components/deck/SlideView";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { blankSlide, buildSlide, LAYOUT_LABELS, LAYOUT_SAMPLES } from "@/lib/deck/layouts";
import { LAYOUTS } from "@/lib/deck/spec";
import type { DeckSlide } from "@/lib/deck/types";
import { useDeckStore } from "@/store/useDeckStore";
import { cn } from "@/lib/utils";

const NewSlide: React.FC<{ theme: Theme }> = ({ theme }) => {
  const [open, setOpen] = useState(false);
  const samples = useRef<{ key: string; label: string; slide: DeckSlide }[]>();
  if (open && !samples.current)
    samples.current = [
      { key: "blank", label: "Blank", slide: blankSlide() },
      ...LAYOUTS.map((l) => ({ key: l, label: LAYOUT_LABELS[l], slide: buildSlide(LAYOUT_SAMPLES[l]) })),
    ];
  const add = (key: string) => {
    useDeckStore.getState().insertSlide(key === "blank" ? blankSlide() : buildSlide(LAYOUT_SAMPLES[key as keyof typeof LAYOUT_SAMPLES]));
    setOpen(false);
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" className="flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-blue-600 text-sm font-medium text-white transition-colors hover:bg-blue-700">
          <Plus className="h-4 w-4" /> New slide
        </button>
      </PopoverTrigger>
      <PopoverContent side="right" align="start" className="max-h-[70vh] w-[520px] overflow-y-auto p-3">
        <p className="mb-3 text-sm font-semibold">Choose a layout</p>
        <div className="grid grid-cols-3 gap-3">
          {samples.current?.map(({ key, label, slide }) => (
            <button key={key} type="button" onClick={() => add(key)} className="group/slide text-left">
              <SlideView slide={slide} theme={theme} className="rounded-md ring-1 ring-border transition group-hover/slide:-translate-y-0.5 group-hover/slide:shadow-md group-hover/slide:ring-2 group-hover/slide:ring-blue-500" />
              <span className="mt-1 block text-xs text-muted-foreground">{label}</span>
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
};

export const SlideRail: React.FC<{ theme: Theme }> = ({ theme }) => {
  const slides = useDeckStore((s) => s.slides);
  const current = useDeckStore((s) => s.current);
  const { goTo, moveSlide, duplicateSlide, removeSlide, patchSlide } = useDeckStore.getState();
  const [order, setOrder] = useState<string[]>([]);
  const list = useRef<HTMLDivElement>(null);
  const dragged = useRef(false);
  const activeId = slides[current]?.id;

  useEffect(() => setOrder(slides.map((s) => s.id)), [slides]);
  useEffect(() => {
    list.current?.querySelector(`[data-slide="${CSS.escape(activeId ?? "")}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [activeId, slides.length]);

  const byId = new Map(slides.map((s, i) => [s.id, { s, i }]));
  return (
    <aside className="flex w-56 shrink-0 flex-col border-r bg-background">
      <div className="border-b p-3"><NewSlide theme={theme} /></div>
      <div ref={list} className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        <Reorder.Group axis="y" values={order} onReorder={setOrder} className="space-y-3">
          {order.map((id, at) => {
            const hit = byId.get(id);
            if (!hit) return null;
            const { s, i } = hit;
            const active = i === current;
            return (
              <Reorder.Item
                key={id}
                value={id}
                data-slide={id}
                onDragStart={() => { dragged.current = true; }}
                onDragEnd={() => { moveSlide(i, order.indexOf(id)); setTimeout(() => { dragged.current = false; }, 0); }}
                whileDrag={{ scale: 1.04, zIndex: 10 }}
                className="group/slide relative flex cursor-pointer gap-2"
                onClick={() => { if (!dragged.current) goTo(i); }}
              >
                <span className={cn("w-4 pt-1 text-right text-xs tabular-nums text-muted-foreground", active && "font-semibold text-blue-600 dark:text-blue-400")}>{at + 1}</span>
                <div className="relative min-w-0 flex-1">
                  <SlideView slide={s} theme={theme} className={cn("rounded-md ring-1 ring-border transition-shadow group-hover/slide:ring-2 group-hover/slide:ring-blue-300", active && "ring-2 ring-blue-600 group-hover/slide:ring-blue-600", s.hidden && "opacity-40")} />
                  {s.hidden && <EyeOff className="absolute left-1.5 top-1.5 h-4 w-4 rounded bg-black/60 p-0.5 text-white" />}
                  <div className="absolute right-1 top-1 flex gap-0.5 opacity-0 transition-opacity focus-within:opacity-100 group-hover/slide:opacity-100">
                    {([
                      ["Duplicate slide", Copy, () => duplicateSlide(i)],
                      [s.hidden ? "Show slide" : "Hide slide when presenting", s.hidden ? Eye : EyeOff, () => patchSlide(i, { hidden: !s.hidden })],
                      ["Delete slide", Trash2, () => removeSlide(i)],
                    ] as const).map(([label, Icon, run]) => (
                      <button key={label} type="button" title={label} aria-label={label} disabled={label === "Delete slide" && slides.length < 2}
                        onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); run(); }}
                        className="rounded bg-black/65 p-1 text-white hover:bg-black/85 disabled:opacity-40"><Icon className="h-3 w-3" /></button>
                    ))}
                  </div>
                </div>
              </Reorder.Item>
            );
          })}
        </Reorder.Group>
      </div>
    </aside>
  );
};
