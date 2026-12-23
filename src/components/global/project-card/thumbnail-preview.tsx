"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Presentation } from "lucide-react";
import type { JsonValue } from "@prisma/client/runtime/library";
import type { Theme } from "@/lib/types";
import { toDeck } from "@/lib/deck/legacy";
import { hasText } from "@/lib/deck/types";
import { isEmptyText } from "@/lib/deck/text";
import { SlideView } from "@/components/deck/SlideView";

type Props = {
  slides: JsonValue;
  theme: Theme;
  title: string;
  /** Flip through the slides while the pointer or focus is on the card. */
  playing: boolean;
};

const STEP = 1500;

const ThumbnailPreview = ({ slides, theme, title, playing }: Props) => {
  const deck = useMemo(() => {
    const all = toDeck(slides).filter((s) => !s.hidden);
    // Unfinished slides make a poor cover.
    const filled = all.filter((s) => s.elements.some((e) => (hasText(e) ? !isEmptyText(e.paras) : e.type === "image" ? e.src : e.type !== "icon")));
    return (filled.length ? filled : all).slice(0, 8);
  }, [slides]);
  const [index, setIndex] = useState(0);
  const still = useReducedMotion();
  const play = playing && deck.length > 1 && !still;

  useEffect(() => {
    if (!play) {
      setIndex(0);
      return;
    }
    // Respond quickly at first, then settle into an even pace.
    let timer = setTimeout(function next() {
      setIndex((i) => (i + 1) % deck.length);
      timer = setTimeout(next, STEP);
    }, 450);
    return () => clearTimeout(timer);
  }, [play, deck.length]);

  if (!deck.length) {
    return (
      <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-muted to-muted/40 text-muted-foreground">
        <Presentation className="h-8 w-8" strokeWidth={1.4} />
        <span className="text-xs">No slides yet</span>
      </div>
    );
  }

  const slide = deck[Math.min(index, deck.length - 1)];
  return (
    <div className="relative aspect-video w-full overflow-hidden" role="img" aria-label={`Preview of ${title}`}>
      <AnimatePresence initial={false}>
        <motion.div
          key={slide.id}
          className="absolute inset-0"
          initial={{ opacity: 0, scale: 1.04 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          <SlideView slide={slide} theme={theme} />
        </motion.div>
      </AnimatePresence>
      {deck.length > 1 && (
        <div className={`absolute inset-x-0 bottom-0 flex gap-1 bg-gradient-to-t from-black/45 to-transparent px-3 pb-2.5 pt-8 transition-opacity duration-300 ${play ? "opacity-100" : "opacity-0"}`} aria-hidden>
          {deck.map((s, i) => (
            <span key={s.id} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/35">
              <motion.span
                className="block h-full origin-left rounded-full bg-white"
                initial={false}
                animate={{ scaleX: i <= index ? 1 : 0 }}
                transition={{ duration: i === index ? 0.45 : 0.15, ease: "easeOut" }}
              />
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

export default ThumbnailPreview;
