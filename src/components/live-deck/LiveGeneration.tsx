"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { AlertCircle, ArrowDown, Check, Loader2, MousePointer2, Sparkles, Square } from "lucide-react";
import { SLIDE_H, SLIDE_W, type DeckSlide } from "@/lib/deck/types";
import { getPalette, isDark, mix } from "@/lib/deck/palette";
import type { LiveSlide } from "@/lib/live/draft";
import type { Theme } from "@/lib/types";
import { cn } from "@/lib/utils";
import { LiveCanvas, liveColors } from "./LiveCanvas";
import css from "./live.module.css";
import { useLiveDeck, type LivePhase } from "./useLiveDeck";

const useWidthScale = (ref: React.RefObject<HTMLElement>) => {
  const [scale, setScale] = useState(0);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const update = () => setScale(node.clientWidth / SLIDE_W);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(node);
    return () => ro.disconnect();
  }, [ref]);
  return scale;
};

/** One slide, scaled to the width it is given. Finished slides are not drawn again. */
const Scaled: React.FC<{ slide: LiveSlide; theme: Theme; picturesPending: boolean; small?: boolean }> = React.memo(({ slide, theme, picturesPending, small }) => {
  const ref = useRef<HTMLDivElement>(null);
  const scale = useWidthScale(ref);
  return (
    <div ref={ref} style={{ width: "100%", height: "100%" }}>
      {scale > 0 && <div className={css.scaled} style={{ width: SLIDE_W, height: SLIDE_H, transform: `scale(${scale})` }}><LiveCanvas slide={slide} theme={theme} picturesPending={picturesPending} small={small} /></div>}
    </div>
  );
});
Scaled.displayName = "Scaled";

/** What the AI is doing now, in a few words. */
const statusOf = (phase: LivePhase, slide: LiveSlide | undefined, pictures: { wanted: number; ready: number }) => {
  if (phase === "connecting") return "Reading your outline";
  if (phase === "pictures") return pictures.ready < pictures.wanted ? `Creating pictures, ${pictures.ready} of ${pictures.wanted} ready` : "Finishing touches";
  if (phase === "done") return "Your presentation is ready";
  if (!slide || slide.done) return "Designing the next slide";
  const doing: Record<string, string> = { chart: "Building a chart", table: "Filling in a table", timeline: "Laying out a timeline", process: "Drawing the steps", stats: "Highlighting the numbers", comparison: "Comparing the options", quote: "Placing a quote", cards: "Arranging the cards", images: "Arranging the pictures", columns: "Balancing the columns", title: "Writing the opening", closing: "Writing the ending" };
  return doing[slide.type] ?? "Writing this slide";
};

export const LiveGeneration: React.FC<{
  projectId: string; title: string; outlines: string[]; theme: Theme;
  /** `saved` is false when the user stopped early, so the slides still have to be stored. */
  onFinish: (slides: DeckSlide[], saved: boolean) => void;
  onBack: () => void;
}> = ({ projectId, title, outlines, theme, onFinish, onBack }) => {
  const live = useLiveDeck(projectId, outlines);
  const { phase, slides, pictures, result } = live;
  /** False once the user scrolls away to read something. */
  const [follow, setFollow] = useState(true);
  const [chosen, setChosen] = useState(0);
  const feed = useRef<HTMLDivElement>(null);
  const column = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const pointer = useRef<HTMLDivElement>(null);
  const still = useReducedMotion();
  const palette = getPalette(theme);

  const newest = Math.max(0, slides.length - 1);
  const working = phase === "connecting" || phase === "writing" || phase === "pictures";
  // Once everything is written, move on to the slide whose picture is being made.
  const waiting = phase === "pictures" ? slides.findIndex((_, i) => live.pending(i)) : -1;
  const focus = phase === "done" ? 0 : waiting >= 0 ? waiting : newest;
  const at = follow ? focus : chosen;
  const finished = slides.filter((s) => s.done).length;

  const show = useCallback((i: number, block: ScrollLogicalPosition = "center") => {
    column.current?.querySelector(`[data-card="${i}"]`)?.scrollIntoView({ block, behavior: still ? "auto" : "smooth" });
  }, [still]);
  useEffect(() => { if (follow) show(focus); }, [follow, focus, show]);
  useEffect(() => { rail.current?.querySelector(`[data-live="${at}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest" }); }, [at]);

  // Leaving now would end the generation, so ask first.
  useEffect(() => {
    if (!working) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [working]);

  // Go on to the editor when everything has been stored.
  const finish = useRef(onFinish);
  finish.current = onFinish;
  useEffect(() => {
    if (phase !== "done" || !result) return;
    const t = setTimeout(() => finish.current(result, true), 1300);
    return () => clearTimeout(t);
  }, [phase, result]);

  // The AI's pointer follows the caret, or rests on the picture being made.
  useLayoutEffect(() => {
    const p = pointer.current;
    const c = column.current;
    if (!p || !c) return;
    const card = c.querySelector(`[data-card="${focus}"]`);
    const caret = card?.querySelector("[data-caret]");
    const target = caret ?? card?.querySelector("[data-waiting]");
    p.style.opacity = working && target ? "1" : "0";
    if (!working || !target) return;
    const a = target.getBoundingClientRect();
    const b = c.getBoundingClientRect();
    p.style.transform = `translate(${Math.round(a.left - b.left + (caret ? 8 : a.width * 0.6))}px, ${Math.round(a.top - b.top + a.height * (caret ? 1.05 : 0.6))}px)`;
  });

  const openNow = useCallback(() => finish.current(slides.filter((s) => s.done).map(({ done: _done, ...s }) => ({ ...s, id: crypto.randomUUID() })), false), [slides]);
  const status = statusOf(phase, slides[newest], pictures);
  const part = phase === "done" ? 1 : ((finished + (pictures.wanted ? pictures.ready / pictures.wanted : 0) * outlines.length * 0.25) / (outlines.length * 1.25));

  const release = () => { if (working && follow) { setChosen(focus); setFollow(false); } };
  // The page takes on a quiet shade of the theme, as the finished presentation will.
  const dark = isDark(palette.bg);
  const page = mix(mix(palette.bg, palette.accent, dark ? 0.07 : 0.09), "#000000", dark ? 0.32 : 0.03);

  return (
    <div className={css.shell} style={{ ["--page" as string]: page, ["--ink" as string]: palette.text, ["--line" as string]: mix(page, palette.text, 0.28), ...liveColors(palette) }}>
      <header className={css.bar}>
        <span className={css.logo}>{phase === "done" ? <Check /> : <Sparkles className={working ? css.breathe : undefined} />}</span>
        <p className={css.name}>{title}</p>
        <p role="status" className={css.count}>{phase === "writing" || phase === "connecting" ? `${Math.max(1, slides.length)} / ${outlines.length}` : phase === "pictures" ? `${outlines.length} slides written` : ""}</p>
        {working && (phase === "pictures"
          ? <button type="button" className={css.button} onClick={() => { live.stop(); openNow(); }}>Skip pictures</button>
          : <button type="button" className={css.button} onClick={live.stop}><Square fill="currentColor" />Stop</button>)}
        <div className={css.track}><div className={css.fill} style={{ width: `${Math.max(3, part * 100)}%` }} /></div>
      </header>

      <div className={css.body}>
        <nav ref={rail} className={css.rail} aria-label="Slides">
          {outlines.map((o, i) => {
            const s = slides[i];
            const busy = working && i === newest && !!s && !s.done;
            return (
              <button key={i} type="button" data-live={i} disabled={!s} aria-current={i === at && !!s} aria-label={`Slide ${i + 1}${s ? "" : ", not started"}`} className={cn(css.thumb, i === at && s && css.here, busy && css.busy)}
                onClick={() => { if (i === focus && working) { setFollow(true); show(i); } else { setChosen(i); setFollow(false); show(i); } }}>
                <span className={css.num}>{i + 1}</span>
                <span className={css.pic}>{s ? <Scaled slide={s} theme={theme} picturesPending={live.pending(i)} small /> : <span className={css.next}><span>{o}</span></span>}</span>
              </button>
            );
          })}
        </nav>

        <main ref={feed} className={css.feed} onWheel={release} onTouchMove={release}>
          <div ref={column} className={css.column}>
            {slides.length === 0 && (
              <div data-card={0} className={cn(css.card, working && css.active)}>
                <div className={css.waiting} style={{ background: palette.gradient ?? palette.bg }}><i className={css.shimmer} style={{ width: "58%", height: "10%" }} /><i className={css.shimmer} style={{ width: "44%", height: "5%" }} /><i className={css.shimmer} style={{ width: "50%", height: "5%" }} /></div>
              </div>
            )}
            {slides.map((s, i) => (
              <section key={s.id} data-card={i} aria-label={`Slide ${i + 1}`} className={cn(css.card, working && i === focus && css.active)}><Scaled slide={s} theme={theme} picturesPending={live.pending(i)} /></section>
            ))}
            {working && outlines[Math.max(1, slides.length)] && <div className={css.queued}><b>{Math.max(1, slides.length) + 1}</b><span>{outlines[Math.max(1, slides.length)]}</span></div>}
            <div ref={pointer} aria-hidden className={css.pointer}><MousePointer2 /><span>Visora AI</span></div>
          </div>
        </main>

        <div className={css.status}>
          <div key={phase + status.replace(/\d+/g, "")} data-live-status className={css.pill}>
            {phase === "done" ? <Check color="#059669" /> : phase === "error" || phase === "stopped" ? <AlertCircle color="#d97706" /> : <Loader2 className={css.spin} />}
            {phase === "error" ? "Generation stopped" : phase === "stopped" ? "You stopped the AI" : status}
          </div>
        </div>
        {!follow && working && <div className={css.float}><button type="button" className={cn(css.button, css.follow)} onClick={() => setFollow(true)}><ArrowDown />Follow the AI</button></div>}
        {(phase === "error" || phase === "stopped") && (
          <div className={css.float}>
            <div role="alert" className={css.notice}>
              <p>{phase === "error" ? live.error : "The slides made so far are kept."}{finished > 0 && phase === "error" && ` ${finished} ${finished === 1 ? "slide is" : "slides are"} ready.`}</p>
              {finished > 0 ? <button type="button" className={cn(css.button, css.primary)} onClick={openNow}>Open {finished} {finished === 1 ? "slide" : "slides"}</button> : <button type="button" className={cn(css.button, css.primary)} onClick={live.retry}>Try again</button>}
              {!finished && <button type="button" className={css.button} onClick={onBack}>Back to themes</button>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
