"use client";

import React, { useEffect, useState } from "react";
import { ImageIcon } from "lucide-react";
import type { DeckElement, ImageElement, TableElement, TextStyle } from "@/lib/deck/types";
import { resolveColor, type Palette } from "@/lib/deck/palette";
import { isEmptyText } from "@/lib/deck/text";
import { ChartView } from "./ChartView";
import { ICONS } from "./icons";
import { shapePath } from "./shapes";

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

const TextBody: React.FC<{ s: TextStyle; palette: Palette; showPlaceholder?: boolean }> = ({ s, palette, showPlaceholder }) => {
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
              }}>{r.t}</span>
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
    <img src={el.src} alt={el.alt} draggable={false} onError={() => setFailed(true)}
      style={{ width: "100%", height: "100%", objectFit: el.fit ?? "cover", borderRadius: radius, display: "block" }} />
  );
};

const TableView: React.FC<{ el: TableElement; palette: Palette }> = ({ el, palette }) => (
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
              }}>{c}</td>
            ))}
          </tr>
        );
      })}
    </tbody>
  </table>
);

interface Props {
  el: DeckElement;
  palette: Palette;
  /** In the editor: show placeholders and hints. */
  interactive?: boolean;
  /** Hide the text while it is being edited in place. */
  hideText?: boolean;
}

/** Draws one element at its natural size. Positioning is the caller's job. */
export const ElementView: React.FC<Props> = React.memo(({ el, palette, interactive, hideText }) => {
  switch (el.type) {
    case "text":
      return (
        <div style={{ width: "100%", height: "100%", ...valignCss(el.valign) }}>
          {!hideText && <TextBody s={el} palette={palette} showPlaceholder={interactive} />}
        </div>
      );
    case "shape": {
      if (el.shape === "line") {
        const t = el.strokeWidth ?? 3;
        return <div style={{ position: "absolute", left: 0, right: 0, top: "50%", height: t, marginTop: -t / 2, borderRadius: t, background: resolveColor(el.fill, palette) }} />;
      }
      return (
        <>
          <svg width={el.w} height={el.h} style={{ position: "absolute", inset: 0, overflow: "visible", filter: el.shadow ? "drop-shadow(0 10px 18px rgba(0,0,0,.22))" : undefined }}>
            <path d={shapePath(el.shape, el.w, el.h, el.radius)} fill={resolveColor(el.fill, palette)}
              stroke={el.stroke ? resolveColor(el.stroke, palette) : "none"} strokeWidth={el.stroke ? el.strokeWidth ?? 2 : 0} strokeLinejoin="round" />
          </svg>
          {!isEmptyText(el.paras) && !hideText && (
            <div style={{ position: "absolute", inset: 0, padding: Math.min(16, el.w * 0.06), ...valignCss(el.valign) }}>
              <TextBody s={el} palette={palette} />
            </div>
          )}
        </>
      );
    }
    case "image":
      return (
        <div style={{ width: "100%", height: "100%", borderRadius: el.radius, boxShadow: el.shadow ? "0 14px 34px rgba(0,0,0,.28)" : undefined }}>
          <ImageView el={el} palette={palette} interactive={interactive} />
        </div>
      );
    case "table": return <TableView el={el} palette={palette} />;
    case "chart": return <ChartView el={el} palette={palette} />;
    case "icon": {
      const Icon = ICONS[el.icon] ?? ICONS.sparkles;
      return <Icon width="100%" height="100%" color={resolveColor(el.color, palette)} strokeWidth={1.8} />;
    }
  }
});
ElementView.displayName = "ElementView";
