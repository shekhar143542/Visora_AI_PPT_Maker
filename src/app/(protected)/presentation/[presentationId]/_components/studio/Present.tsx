"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion, type Variants } from "framer-motion";
import { ChevronLeft, ChevronRight, Maximize, StickyNote, X } from "lucide-react";
import type { Theme } from "@/lib/types";
import { SLIDE_H, SLIDE_W, type DeckSlide, type SlideTransition } from "@/lib/deck/types";
import { SlideCanvas } from "@/components/deck/SlideView";
import { cleanLink } from "@/lib/deck/video";
import { cn } from "@/lib/utils";

const VARIANTS: Record<SlideTransition, Variants> = {
  none: { enter: {}, center: {}, exit: {} },
  fade: { enter: { opacity: 0 }, center: { opacity: 1 }, exit: { opacity: 0 } },
  slide: { enter: (d: number) => ({ x: d > 0 ? "100%" : "-100%" }), center: { x: 0 }, exit: (d: number) => ({ x: d > 0 ? "-100%" : "100%" }) },
  zoom: { enter: (d: number) => ({ opacity: 0, scale: d > 0 ? 0.8 : 1.2 }), center: { opacity: 1, scale: 1 }, exit: (d: number) => ({ opacity: 0, scale: d > 0 ? 1.2 : 0.8 }) },
  flip: { enter: (d: number) => ({ opacity: 0, rotateY: d > 0 ? 75 : -75 }), center: { opacity: 1, rotateY: 0 }, exit: (d: number) => ({ opacity: 0, rotateY: d > 0 ? -75 : 75 }) },
};

export const Present: React.FC<{ slides: DeckSlide[]; start: number; theme: Theme; onClose: (lastId?: string) => void }> = ({ slides: all, start, theme, onClose }) => {
  const [slides] = useState(() => {
    const shown = all.filter((s) => !s.hidden);
    return shown.length ? shown : all;
  });
  const [[index, dir], setIndex] = useState<[number, number]>(() => [Math.max(0, slides.findIndex((s) => s.id === all[start]?.id)), 1]);
  const [ended, setEnded] = useState(false);
  const [notes, setNotes] = useState(false);
  const [idle, setIdle] = useState(false);
  const [scale, setScale] = useState(1);
  const [seconds, setSeconds] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const still = useReducedMotion();
  const wasFull = useRef(false);

  const latest = useRef({ index, ended, onClose });
  latest.current = { index, ended, onClose };

  const close = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    latest.current.onClose(slides[latest.current.index]?.id);
  }, [slides]);
  const go = useCallback((step: number) => {
    const { index: i, ended: e } = latest.current;
    if (e) {
      if (step > 0) close(); else setEnded(false);
      return;
    }
    if (i + step >= slides.length) { setEnded(true); return; }
    if (i + step >= 0) setIndex([i + step, step]);
  }, [slides.length, close]);

  useEffect(() => {
    const node = root.current!;
    node.focus();
    node.requestFullscreen?.().catch(() => { /* Still works in the window. */ });
    const fit = () => setScale(Math.min(window.innerWidth / SLIDE_W, window.innerHeight / SLIDE_H));
    fit();
    const clock = setInterval(() => setSeconds((s) => s + 1), 1000);
    const onFull = () => {
      // The browser uses Escape to leave full screen, so treat that as the end of the show.
      if (document.fullscreenElement) wasFull.current = true;
      else if (wasFull.current) latest.current.onClose(slides[latest.current.index]?.id);
    };
    window.addEventListener("resize", fit);
    document.addEventListener("fullscreenchange", onFull);
    return () => {
      clearInterval(clock);
      clearTimeout(timer.current);
      window.removeEventListener("resize", fit);
      document.removeEventListener("fullscreenchange", onFull);
    };
  }, [slides]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key;
      if (["ArrowRight", "ArrowDown", "PageDown", " ", "Enter"].includes(k)) go(1);
      else if (["ArrowLeft", "ArrowUp", "PageUp", "Backspace"].includes(k)) go(-1);
      else if (k === "Home") { setEnded(false); setIndex([0, -1]); }
      else if (k === "End") { setEnded(false); setIndex([slides.length - 1, 1]); }
      else if (k === "Escape") close();
      else if (k.toLowerCase() === "n") setNotes((v) => !v);
      else return;
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [go, close, slides.length]);

  const slide = slides[index];
  const kind = still ? "none" : slide.transition ?? "fade";
  const wake = () => {
    setIdle(false);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setIdle(true), 2200);
  };
  const btn = "rounded-full p-2 text-white/85 transition hover:bg-white/15 hover:text-white";
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

  return createPortal(
    <div ref={root} tabIndex={-1} role="dialog" aria-label="Presentation" className={cn("fixed inset-0 z-[100] overflow-hidden bg-black outline-none", idle && "cursor-none")} onPointerMove={wake}
      onClick={(e) => go(e.clientX < window.innerWidth / 5 ? -1 : 1)}>
      <div className="absolute left-1/2 top-1/2 overflow-hidden" style={{ width: SLIDE_W * scale, height: SLIDE_H * scale, transform: "translate(-50%,-50%)", perspective: 1800 }}>
        <AnimatePresence initial={false} custom={dir}>
          <motion.div key={slide.id} custom={dir} variants={VARIANTS[kind]} initial="enter" animate="center" exit="exit"
            transition={{ duration: kind === "none" ? 0 : 0.55, ease: [0.22, 1, 0.36, 1] }} className="absolute inset-0">
            <div style={{ transform: `scale(${scale})`, transformOrigin: "0 0", width: SLIDE_W, height: SLIDE_H }}>
              <SlideCanvas slide={slide} theme={theme} animate onLink={(link) => {
                if (!link.startsWith("slide:")) { const url = cleanLink(link); if (url) window.open(url, "_blank", "noopener,noreferrer"); return; }
                const to = slides.findIndex((x) => x.id === link.slice(6));
                if (to >= 0) setIndex([to, to > index ? 1 : -1]);
              }} />
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
      {ended && <div className="absolute inset-0 flex items-center justify-center bg-black text-lg text-white/70">End of presentation. Click to exit.</div>}
      {notes && (
        <div className="absolute inset-x-0 bottom-0 max-h-[34vh] overflow-y-auto bg-black/85 px-8 pb-20 pt-5 text-white backdrop-blur" onClick={(e) => e.stopPropagation()}>
          <p className="mb-1 text-xs uppercase tracking-wide text-white/50">Speaker notes</p>
          <p className="whitespace-pre-wrap text-lg leading-relaxed">{slide.notes || "No notes for this slide."}</p>
        </div>
      )}
      <div className={cn("absolute bottom-5 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full bg-black/70 px-2 py-1 backdrop-blur transition-opacity duration-300", idle && "opacity-0")} onClick={(e) => e.stopPropagation()}>
        <button type="button" aria-label="Previous slide" className={btn} onClick={() => go(-1)}><ChevronLeft className="h-5 w-5" /></button>
        <span className="min-w-14 text-center text-sm tabular-nums text-white/85">{index + 1} / {slides.length}</span>
        <button type="button" aria-label="Next slide" className={btn} onClick={() => go(1)}><ChevronRight className="h-5 w-5" /></button>
        <span className="px-2 text-sm tabular-nums text-white/60">{clock}</span>
        <button type="button" aria-label="Speaker notes (N)" title="Speaker notes (N)" className={cn(btn, notes && "bg-white/20")} onClick={() => setNotes((v) => !v)}><StickyNote className="h-4 w-4" /></button>
        <button type="button" aria-label="Full screen" className={btn} onClick={() => root.current?.requestFullscreen?.().catch(() => {})}><Maximize className="h-4 w-4" /></button>
        <button type="button" aria-label="Exit" className={btn} onClick={close}><X className="h-4 w-4" /></button>
      </div>
      <div className="absolute inset-x-0 bottom-0 h-1 bg-white/10"><div className="h-full bg-white/60 transition-[width] duration-500" style={{ width: `${((index + 1) / slides.length) * 100}%` }} /></div>
    </div>,
    document.body
  );
};
