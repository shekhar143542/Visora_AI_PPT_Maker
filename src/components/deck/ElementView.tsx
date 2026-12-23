"use client";

import React, { useEffect, useState } from "react";
import { ImageIcon, Play } from "lucide-react";
import type { DeckElement, ImageElement, ImageFilter, TableElement, TextStyle, VideoElement } from "@/lib/deck/types";
import { resolveColor, type Palette } from "@/lib/deck/palette";
import { isEmptyText } from "@/lib/deck/text";
import { artSource } from "@/lib/deck/artwork";
import { ChartView } from "./ChartView";
import { ICONS } from "./icons";
import { shapePath } from "./shapes";
import { videoInfo } from "@/lib/deck/video";

export const FILTERS: Record<ImageFilter, string> = {
  none: "none", grayscale: "grayscale(1)", warm: "sepia(.35) saturate(1.25)", cool: "hue-rotate(-12deg) saturate(.9) brightness(1.04)",
  vivid: "saturate(1.5) contrast(1.08)", fade: "contrast(.82) brightness(1.12) saturate(.8)", dark: "brightness(.6)",
};

/** Themes can be sharp or soft. Pills and thin bars keep their round ends. */
export const cardRadius = (el: { h: number; radius?: number }, palette: Palette) => {
  const r = el.radius ?? 16;
  return r * 2 >= el.h - 1 ? r : r * palette.corners;
};

export const textCss = (s: TextStyle, palette: Palette): React.CSSProperties => ({
  fontSize: s.font === "heading" ? s.size * palette.heading.scale : s.size,
  fontFamily: s.font === "heading" ? palette.heading.font : s.font,
  color: resolveColor(s.color, palette),
  fontWeight: s.bold ? (s.font === "heading" ? palette.heading.weight : 700) : 400,
  fontStyle: s.italic ? "italic" : undefined,
  textDecoration: [s.underline && "underline", s.strike && "line-through"].filter(Boolean).join(" ") || undefined,
  textAlign: s.align ?? "left",
  lineHeight: s.lineHeight ?? 1.35,
  whiteSpace: "pre-wrap",
  overflowWrap: "break-word",
});

export const valignCss = (v?: TextStyle["valign"]): React.CSSProperties => ({
  display: "flex",
  flexDirection: "column",
  justifyContent: v === "middle" ? "center" : v === "bottom" ? "flex-end" : "flex-start",
});

type RenderText = (text: string) => React.ReactNode;

const TextBody: React.FC<{ s: TextStyle; palette: Palette; showPlaceholder?: boolean; renderText?: RenderText }> = ({ s, palette, showPlaceholder, renderText }) => {
  if (isEmptyText(s.paras)) {
    return showPlaceholder && s.placeholder
      ? <div style={{ ...textCss(s, palette), opacity: 0.4 }}>{s.placeholder}</div>
      : null;
  }
  const list = s.list && s.list !== "none" ? s.list : null;
  let n = 0;
  return (
    <div style={textCss(s, palette)}>
      {s.paras.map((p, i) => {
        const empty = !p.some((r) => r.t);
        if (!empty) n++;
        return (
          <div key={i} style={list ? { paddingLeft: "1.5em", position: "relative" } : undefined}>
            {list && !empty && (
              <span style={{ position: "absolute", left: 0, color: s.color === "onAccent" ? "inherit" : palette.accent, fontWeight: 700 }}>
                {list === "bullet" ? "•" : `${n}.`}
              </span>
            )}
            {empty ? <br /> : p.map((r, k) => (
              <span key={k} style={{
                fontWeight: r.b === undefined ? undefined : r.b ? 700 : 400,
                fontStyle: r.i ? "italic" : undefined,
                textDecoration: [r.u && "underline", r.s && "line-through"].filter(Boolean).join(" ") || undefined,
                color: r.c ? resolveColor(r.c, palette) : undefined,
              }}>{renderText ? renderText(r.t) : r.t}</span>
            ))}
          </div>
        );
      })}
    </div>
  );
};

const ImageView: React.FC<{ el: ImageElement; palette: Palette; interactive?: boolean }> = ({ el, palette, interactive }) => {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [el.src]);
  const radius = el.radius ?? 0;
  if (!el.src || failed) {
    const size = Math.min(el.w, el.h);
    return (
      <div style={{
        width: "100%", height: "100%", borderRadius: radius, overflow: "hidden", display: "flex", flexDirection: "column", gap: 12,
        alignItems: "center", justifyContent: "center", color: palette.accent, textAlign: "center",
        background: `linear-gradient(135deg, ${palette.accentSoft}, ${palette.surface})`,
      }}>
        <ImageIcon size={Math.max(20, Math.min(56, size / 5))} strokeWidth={1.4} />
        {interactive && size > 120 && (
          <span style={{ fontSize: 16, color: palette.muted, padding: "0 16px" }}>
            {failed ? "This image is no longer available" : "Double-click to add an image"}
          </span>
        )}
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={artSource(el.src, palette)} alt={el.alt} draggable={false} onError={() => setFailed(true)}
      style={{
        width: "100%", height: "100%", objectFit: el.fit ?? "cover", display: "block",
        objectPosition: `${(el.fx ?? 0.5) * 100}% ${(el.fy ?? 0.5) * 100}%`,
        transform: el.zoom && el.zoom > 1 ? `scale(${el.zoom})` : undefined, transformOrigin: `${(el.fx ?? 0.5) * 100}% ${(el.fy ?? 0.5) * 100}%`,
        filter: el.filter && el.filter !== "none" ? FILTERS[el.filter] : undefined,
      }} />
  );
};

const TableView: React.FC<{ el: TableElement; palette: Palette; renderText?: RenderText }> = ({ el, palette, renderText }) => (
  <table style={{ width: "100%", height: "100%", borderCollapse: "separate", borderSpacing: 0, tableLayout: "fixed", fontSize: el.size, lineHeight: 1.25, borderRadius: 14, overflow: "hidden", border: `1px solid ${palette.border}` }}>
    <tbody>
      {el.cells.map((row, r) => {
        const head = el.header && r === 0;
        return (
          <tr key={r}>
            {row.map((c, k) => (
              <td key={k} style={{
                padding: "7px 14px", verticalAlign: "middle", overflowWrap: "break-word",
                fontWeight: head ? 700 : 400,
                color: head ? palette.onAccent : palette.text,
                background: head ? palette.accent : r % 2 ? palette.bg : palette.surface,
                borderTop: r && !head ? `1px solid ${palette.border}` : undefined,
              }}>{renderText ? renderText(c) : c}</td>
            ))}
          </tr>
        );
      })}
    </tbody>
  </table>
);

const VideoView: React.FC<{ el: VideoElement; palette: Palette }> = ({ el, palette }) => {
  const info = videoInfo(el.url);
  return (
    <div style={{ position: "relative", width: "100%", height: "100%", borderRadius: el.radius ?? 16, overflow: "hidden", background: palette.surface, border: `1px solid ${palette.border}` }}>
      {info?.poster && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={info.poster} alt="" draggable={false} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
      )}
      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ width: 84, height: 84, borderRadius: 42, background: palette.accent, color: palette.onAccent, display: "flex", alignItems: "center", justifyContent: "center" }}><Play size={36} fill="currentColor" /></div>
      </div>
    </div>
  );
};

interface Props {
  el: DeckElement;
  palette: Palette;
  /** In the editor: show placeholders and hints. */
  interactive?: boolean;
  /** Hide the text while it is being edited in place. */
  hideText?: boolean;
  /** Draws each piece of text, for example with a typing effect. */
  renderText?: RenderText;
}

/** Draws one element at its natural size. Positioning is the caller's job. */
export const ElementView: React.FC<Props> = React.memo(({ el, palette, interactive, hideText, renderText }) => {
  switch (el.type) {
    case "text":
      return (
        <div style={{ width: "100%", height: "100%", ...valignCss(el.valign) }}>
          {!hideText && <TextBody s={el} palette={palette} showPlaceholder={interactive} renderText={renderText} />}
        </div>
      );
    case "shape": {
      if (el.shape === "line") {
        const t = el.strokeWidth ?? 3;
        if (el.arrow) {
          const c = resolveColor(el.fill, palette);
          const y = el.h / 2;
          const a = t * 1.6 + 7;
          return (
            <svg width={el.w} height={el.h} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
              <line x1={el.arrow === "both" ? a : 0} x2={el.w - a} y1={y} y2={y} stroke={c} strokeWidth={t} />
              <path d={`M${el.w},${y} l${-a * 1.3},${-a * 0.7} v${a * 1.4} Z`} fill={c} />
              {el.arrow === "both" && <path d={`M0,${y} l${a * 1.3},${-a * 0.7} v${a * 1.4} Z`} fill={c} />}
            </svg>
          );
        }
        return <div style={{ position: "absolute", left: 0, right: 0, top: "50%", height: t, marginTop: -t / 2, borderRadius: t, background: resolveColor(el.fill, palette) }} />;
      }
      return (
        <>
          <svg width={el.w} height={el.h} style={{ position: "absolute", inset: 0, overflow: "visible", filter: el.shadow ? "drop-shadow(0 10px 18px rgba(0,0,0,.22))" : undefined }}>
            <path d={shapePath(el.shape, el.w, el.h, cardRadius(el, palette))} fill={resolveColor(el.fill, palette)}
              stroke={el.stroke ? resolveColor(el.stroke, palette) : "none"} strokeWidth={el.stroke ? el.strokeWidth ?? 2 : 0} strokeLinejoin="round" />
          </svg>
          {!isEmptyText(el.paras) && !hideText && (
            <div style={{ position: "absolute", inset: 0, padding: Math.min(16, el.w * 0.06), ...valignCss(el.valign) }}>
              <TextBody s={el} palette={palette} renderText={renderText} />
            </div>
          )}
        </>
      );
    }
    case "image":
      return (
        <div style={{ width: "100%", height: "100%", borderRadius: el.radius, overflow: "hidden", boxShadow: el.shadow ? "0 14px 34px rgba(0,0,0,.28)" : undefined }}>
          <ImageView el={el} palette={palette} interactive={interactive} />
        </div>
      );
    case "table": return <TableView el={el} palette={palette} renderText={renderText} />;
    case "video": return <VideoView el={el} palette={palette} />;
    case "chart": return <ChartView el={el} palette={palette} />;
    case "icon": {
      const Icon = ICONS[el.icon] ?? ICONS.sparkles;
      return <Icon width="100%" height="100%" color={resolveColor(el.color, palette)} strokeWidth={1.8} />;
    }
  }
});
ElementView.displayName = "ElementView";
