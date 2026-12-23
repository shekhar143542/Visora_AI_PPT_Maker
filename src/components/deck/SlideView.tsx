"use client";

import React, { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Theme } from "@/lib/types";
import { SLIDE_H, SLIDE_W, type DeckElement, type DeckSlide } from "@/lib/deck/types";
import { getPalette, resolveColor, type Palette } from "@/lib/deck/palette";
import { videoInfo } from "@/lib/deck/video";
import { cn } from "@/lib/utils";
import { ElementView } from "./ElementView";
import { ThemeDecor } from "./ThemeDecor";

export const elementBox = (el: DeckElement): React.CSSProperties => ({
  position: "absolute", left: el.x, top: el.y, width: el.w, height: el.h, opacity: el.opacity ?? 1,
  transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
});

export const SlideBackdrop: React.FC<{ slide: DeckSlide; palette: Palette; theme: Theme }> = ({ slide, palette, theme }) => {
  const b = slide.background;
  return (
    <div style={{
      position: "absolute", inset: 0,
      background: b?.color ? resolveColor(b.color, palette) : palette.gradient ?? palette.bg,
    }}>
      {!b?.color && !b?.image && <ThemeDecor theme={theme} palette={palette} />}
      {b?.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={b.image} alt="" draggable={false} style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover" }} />
      )}
      {b?.image && !!b.dim && <div style={{ position: "absolute", inset: 0, background: "#000", opacity: b.dim }} />}
    </div>
  );
};

/** Footer text and slide number, the same on every slide that has them. */
export const SlideFooter: React.FC<{ slide: DeckSlide; palette: Palette }> = ({ slide, palette }) => {
  const f = slide.footer;
  if (!f?.text && !f?.number) return null;
  const color = slide.background?.color === "accent" ? palette.onAccent : slide.background?.image || slide.background?.color?.startsWith("#") ? "#e5e7eb" : palette.muted;
  return (
    <div style={{ position: "absolute", left: 80, right: 80, bottom: 18, display: "flex", justifyContent: "space-between", fontSize: 14, lineHeight: "20px", color }}>
      <span>{f.text}</span><span>{f.number ? slide.slideOrder + 1 : ""}</span>
    </div>
  );
};

/** The slide at its real size, 1280 x 720. */
export const SlideCanvas = React.forwardRef<HTMLDivElement, {
  slide: DeckSlide; theme: Theme; animate?: boolean;
  /** While presenting: links can be clicked and videos play. */
  onLink?: (link: string) => void;
}>(
  ({ slide, theme, animate, onLink }, ref) => {
    const palette = useMemo(() => getPalette(theme), [theme]);
    let order = 0;
    return (
      <div ref={ref} style={{ position: "relative", width: SLIDE_W, height: SLIDE_H, overflow: "hidden", fontFamily: theme.fontFamily, color: palette.text }}>
        <SlideBackdrop slide={slide} palette={palette} theme={theme} />
        {slide.elements.map((el) => {
          const anim = animate && el.animation && el.animation !== "none" ? el.animation : null;
          return (
            <div key={el.id} style={{ ...elementBox(el), cursor: onLink && el.link ? "pointer" : undefined }} data-link={el.link ?? (el.type === "video" ? videoInfo(el.url)?.watch : undefined)}
              {...(onLink && el.link && { role: "link", tabIndex: 0, onClick: (e: React.MouseEvent) => { e.stopPropagation(); onLink(el.link!); } })}
              {...(onLink && el.type === "video" && { onClick: (e: React.MouseEvent) => e.stopPropagation() })}>
              <div className={anim ? `deck-in deck-in-${anim}` : undefined}
                style={{ width: "100%", height: "100%", position: "relative", ...(anim && { animationDelay: `${Math.min(order++ * 70, 1100) + 150}ms` }) }}>
                {onLink && el.type === "video" && videoInfo(el.url)
                  ? <iframe src={videoInfo(el.url)!.embed} title="Video" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen style={{ width: "100%", height: "100%", border: 0, borderRadius: el.radius ?? 16 }} />
                  : <ElementView el={el} palette={palette} />}
              </div>
            </div>
          );
        })}
        <SlideFooter slide={slide} palette={palette} />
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
