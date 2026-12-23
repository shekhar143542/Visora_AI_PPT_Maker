"use client";

import React, { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Theme } from "@/lib/types";
import { SLIDE_H, SLIDE_W, type DeckElement, type DeckSlide } from "@/lib/deck/types";
import { getPalette, resolveColor, type Palette } from "@/lib/deck/palette";
import { cn } from "@/lib/utils";
import { ElementView } from "./ElementView";

export const elementBox = (el: DeckElement): React.CSSProperties => ({
  position: "absolute", left: el.x, top: el.y, width: el.w, height: el.h, opacity: el.opacity ?? 1,
  transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
});

export const SlideBackdrop: React.FC<{ slide: DeckSlide; palette: Palette }> = ({ slide, palette }) => {
  const b = slide.background;
  return (
    <div style={{
      position: "absolute", inset: 0,
      background: b?.color ? resolveColor(b.color, palette) : palette.gradient ?? palette.bg,
    }}>
      {b?.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={b.image} alt="" draggable={false} style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover" }} />
      )}
      {b?.image && !!b.dim && <div style={{ position: "absolute", inset: 0, background: "#000", opacity: b.dim }} />}
    </div>
  );
};

/** The slide at its real size, 1280 x 720. */
export const SlideCanvas = React.forwardRef<HTMLDivElement, { slide: DeckSlide; theme: Theme; animate?: boolean }>(
  ({ slide, theme, animate }, ref) => {
    const palette = useMemo(() => getPalette(theme), [theme]);
    let order = 0;
    return (
      <div ref={ref} style={{ position: "relative", width: SLIDE_W, height: SLIDE_H, overflow: "hidden", fontFamily: theme.fontFamily, color: palette.text }}>
        <SlideBackdrop slide={slide} palette={palette} />
        {slide.elements.map((el) => {
          const anim = animate && el.animation && el.animation !== "none" ? el.animation : null;
          return (
            <div key={el.id} style={elementBox(el)}>
              <div className={anim ? `deck-in deck-in-${anim}` : undefined}
                style={{ width: "100%", height: "100%", position: "relative", ...(anim && { animationDelay: `${Math.min(order++ * 70, 1100) + 150}ms` }) }}>
                <ElementView el={el} palette={palette} />
              </div>
            </div>
          );
        })}
      </div>
    );
  }
);
SlideCanvas.displayName = "SlideCanvas";

/** The slide scaled to the width of its container. */
export const SlideView: React.FC<{ slide: DeckSlide; theme: Theme; animate?: boolean; className?: string }> = React.memo(
  ({ slide, theme, animate, className }) => {
    const ref = useRef<HTMLDivElement>(null);
    const [scale, setScale] = useState(0);
    useLayoutEffect(() => {
      const node = ref.current;
      if (!node) return;
      const update = () => setScale(node.clientWidth / SLIDE_W);
      update();
      const ro = new ResizeObserver(update);
      ro.observe(node);
      return () => ro.disconnect();
    }, []);
    return (
      <div ref={ref} className={cn("relative w-full aspect-video overflow-hidden", className)}>
        {scale > 0 && (
          <div className="pointer-events-none select-none" style={{ transform: `scale(${scale})`, transformOrigin: "0 0", width: SLIDE_W, height: SLIDE_H }}>
            <SlideCanvas slide={slide} theme={theme} animate={animate} />
          </div>
        )}
      </div>
    );
  }
);
SlideView.displayName = "SlideView";
