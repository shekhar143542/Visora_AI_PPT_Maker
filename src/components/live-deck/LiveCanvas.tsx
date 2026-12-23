"use client";

import React, { useMemo } from "react";
import { Sparkles } from "lucide-react";
import { ElementView } from "@/components/deck/ElementView";
import { elementBox, SlideBackdrop } from "@/components/deck/SlideView";
import { getPalette, mix, type Palette } from "@/lib/deck/palette";
import { SLIDE_H, SLIDE_W, type DeckElement } from "@/lib/deck/types";
import { keysOf, type LiveSlide } from "@/lib/live/draft";
import { MARK } from "@/lib/live/partial";
import type { Theme } from "@/lib/types";
import css from "./live.module.css";

export const liveColors = (p: Palette): React.CSSProperties => ({ ["--accent-ink" as string]: p.accent, ["--soft" as string]: p.accentSoft, ["--mid" as string]: mix(p.accentSoft, p.accent, 0.35) }) as React.CSSProperties;

/** Real words, then the caret, then a soft shimmer where words are still to come. */
const typing = (text: string): React.ReactNode => {
  const at = text.indexOf(MARK);
  if (at < 0) return text;
  const written = text.slice(0, at);
  return (
    <>
      {written}
      {written && <span data-caret className={css.caret} />}
      <span className={css.ghost} aria-hidden>{text.slice(at + 1)}</span>
    </>
  );
};

const Waiting: React.FC<{ label: string; radius?: number; small: boolean }> = ({ label, radius, small }) => (
  <div data-waiting className={css.shimmer} style={{ width: "100%", height: "100%", borderRadius: radius ?? 16, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14 }}>
    <Sparkles size={small ? 60 : 40} strokeWidth={1.4} className={css.breathe} />
    {!small && <span style={{ fontSize: 18 }}>{label}</span>}
  </div>
);

const Part: React.FC<{ el: DeckElement; slide: LiveSlide; theme: Theme; picturesPending: boolean; small: boolean }> = React.memo(({ el, slide, theme, picturesPending, small }) => {
  const palette = useMemo(() => getPalette(theme), [theme]);
  if (el.type === "image" && !el.src && (!slide.done || picturesPending)) return <Waiting label={slide.done ? "Creating the picture" : "Choosing a picture"} radius={el.radius} small={small} />;
  if (el.type === "chart" && !slide.done) return <Waiting label="Drawing the chart" small={small} />;
  const arrived = el.type === "image" || el.type === "chart";
  return <div key={arrived ? "ready" : "text"} className={arrived ? css.arrive : undefined} style={{ width: "100%", height: "100%", position: "relative" }}><ElementView el={el} palette={palette} renderText={typing} /></div>;
});
Part.displayName = "Part";

/** A slide at its real size that can be redrawn many times a second while the AI writes it. */
export const LiveCanvas: React.FC<{ slide: LiveSlide; theme: Theme; picturesPending: boolean; small?: boolean }> = ({ slide, theme, picturesPending, small = false }) => {
  const palette = useMemo(() => getPalette(theme), [theme]);
  const keys = keysOf(slide.elements);
  return (
    <div style={{ position: "relative", width: SLIDE_W, height: SLIDE_H, overflow: "hidden", fontFamily: theme.fontFamily, color: palette.text, ...liveColors(palette) }}>
      <SlideBackdrop slide={slide} palette={palette} theme={theme} />
      {slide.elements.map((el, i) => (
        <div key={keys[i]} className={css.part} style={elementBox(el)}>
          <div className={css.appear} style={{ width: "100%", height: "100%", position: "relative", animationDelay: `${Math.min(i * 28, 360)}ms` }}>
            <Part el={el} slide={slide} theme={theme} picturesPending={picturesPending} small={small} />
          </div>
        </div>
      ))}
    </div>
  );
};
