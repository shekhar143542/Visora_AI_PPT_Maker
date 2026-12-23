"use client";

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { PencilLine, RotateCw } from "lucide-react";
import type { Theme } from "@/lib/types";
import { hasText, SLIDE_H, SLIDE_W, type DeckElement } from "@/lib/deck/types";
import { getPalette } from "@/lib/deck/palette";
import { ElementView } from "@/components/deck/ElementView";
import { elementBox, SlideBackdrop, SlideFooter } from "@/components/deck/SlideView";
import { expandGroups, useDeckStore } from "@/store/useDeckStore";
import { TextEditor } from "./TextEditor";
import { TableEditor } from "./TableEditor";
import { bounds, snapEdge, snapMove, type Guide } from "./snap";

const HANDLES = [
  { sx: -1, sy: -1, cur: "nwse-resize" }, { sx: 0, sy: -1, cur: "ns-resize" }, { sx: 1, sy: -1, cur: "nesw-resize" },
  { sx: 1, sy: 0, cur: "ew-resize" }, { sx: 1, sy: 1, cur: "nwse-resize" }, { sx: 0, sy: 1, cur: "ns-resize" },
  { sx: -1, sy: 1, cur: "nesw-resize" }, { sx: -1, sy: 0, cur: "ew-resize" },
];
const BLUE = "#3b82f6";

interface Props {
  theme: Theme;
  /** null fits the slide to the window. */
  zoom: number | null;
  onScale: (scale: number) => void;
  onReplaceImage: (id: string) => void;
  onEditChart: (id: string) => void;
  gridlines?: boolean;
  onDropFiles: (files: File[], at: { x: number; y: number }) => void;
  onContextMenu: (at: { x: number; y: number }, onElement: boolean) => void;
}

export const Canvas: React.FC<Props> = ({ theme, zoom, onScale, onReplaceImage, onEditChart, gridlines, onDropFiles, onContextMenu }) => {
  const slide = useDeckStore((s) => s.slides[s.current]);
  const selected = useDeckStore((s) => s.selected);
  const editing = useDeckStore((s) => s.editing);
  const painting = useDeckStore((s) => !!s.styleClip);
  const wrap = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(0.5);
  const [guides, setGuides] = useState<Guide[]>([]);
  const [marquee, setMarquee] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [dropping, setDropping] = useState(false);
  const [readout, setReadout] = useState<string | null>(null);
  const palette = useMemo(() => getPalette(theme), [theme]);
  const scale = zoom ?? fit;

  useLayoutEffect(() => {
    const node = wrap.current!;
    const update = () => setFit(Math.max(0.1, Math.min((node.clientWidth - 64) / SLIDE_W, (node.clientHeight - 56) / SLIDE_H)));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(node);
    return () => ro.disconnect();
  }, []);
  useEffect(() => onScale(scale), [scale, onScale]);

  const toSlide = useCallback((e: { clientX: number; clientY: number }) => {
    const r = stage.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale };
  }, [scale]);

  /** Follow the pointer until release, wherever it goes. */
  const track = (e: React.PointerEvent, move: (e: PointerEvent) => void, end?: () => void) => {
    const id = e.pointerId;
    const onMove = (ev: PointerEvent) => { if (ev.pointerId === id) move(ev); };
    const done = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", done);
      window.removeEventListener("pointercancel", done);
      setGuides([]);
      setReadout(null);
      end?.();
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", done);
    window.addEventListener("pointercancel", done);
  };

  const store = useDeckStore.getState;

  const startMove = (e: React.PointerEvent, el: DeckElement) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    if (store().styleClip) {
      store().pasteStyle([el.id]);
      store().clearStyle();
      store().select([el.id]);
      return;
    }
    const was = store().selected;
    let ids = was;
    if (e.shiftKey || e.metaKey || e.ctrlKey) {
      const mine = expandGroups(slide.elements, [el.id]);
      ids = was.includes(el.id) ? was.filter((i) => !mine.includes(i)) : [...was, ...mine];
      store().select(ids);
      if (!ids.includes(el.id)) return;
    } else if (!was.includes(el.id)) {
      ids = expandGroups(slide.elements, [el.id]);
      store().select(ids);
    } else if (editing) store().setEditing(null);

    const from = toSlide(e);
    const start = slide.elements.filter((x) => ids.includes(x.id) && !x.locked);
    if (!start.length) return;
    const others = slide.elements.filter((x) => !ids.includes(x.id));
    const at = new Map(start.map((x) => [x.id, { x: x.x, y: x.y }]));
    const box = bounds(start);
    let moved = false;
    track(e, (ev) => {
      const p = toSlide(ev);
      let dx = p.x - from.x;
      let dy = p.y - from.y;
      if (!moved) {
        if (Math.hypot(dx, dy) * scale < 4) return;
        moved = true;
        store().checkpoint();
      }
      if (ev.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
      if (!ev.altKey) {
        const s = snapMove({ ...box, x: box.x + dx, y: box.y + dy }, others, 6 / scale);
        dx += s.dx;
        dy += s.dy;
        setGuides(s.guides);
      } else setGuides([]);
      store().patchElements([...at.keys()], (x) => ({ x: Math.round(at.get(x.id)!.x + dx), y: Math.round(at.get(x.id)!.y + dy) }), false);
    }, () => {
      // A plain click on one of several selected elements narrows the selection to it.
      if (!moved && ids.length > 1 && !e.shiftKey && !e.metaKey && !e.ctrlKey) store().select([el.id]);
    });
  };

  const startResize = (e: React.PointerEvent, el: DeckElement, sx: number, sy: number) => {
    e.stopPropagation();
    e.preventDefault();
    const from = toSlide(e);
    const rot = ((el.rotation ?? 0) * Math.PI) / 180;
    const cos = Math.cos(rot);
    const sin = Math.sin(rot);
    const others = slide.elements.filter((x) => x.id !== el.id);
    const ratio = el.w / el.h;
    const min = el.type === "shape" && el.shape === "line" ? 4 : 16;
    let began = false;
    track(e, (ev) => {
      if (!began) { began = true; store().checkpoint(); }
      const p = toSlide(ev);
      if (!rot && !ev.altKey) {
        // Snap the dragged edge.
        const g: Guide[] = [];
        const ex = sx ? snapEdge("x", (sx > 0 ? el.x + el.w : el.x) + p.x - from.x, others, 6 / scale) : null;
        const ey = sy ? snapEdge("y", (sy > 0 ? el.y + el.h : el.y) + p.y - from.y, others, 6 / scale) : null;
        if (ex) { p.x += ex.delta; g.push({ axis: "x", at: ex.at }); }
        if (ey) { p.y += ey.delta; g.push({ axis: "y", at: ey.at }); }
        setGuides(g);
      }
      const dx = p.x - from.x;
      const dy = p.y - from.y;
      // Pointer movement in the element's own, unrotated frame.
      const lx = dx * cos + dy * sin;
      const ly = -dx * sin + dy * cos;
      let w = Math.max(min, el.w + lx * sx);
      let h = Math.max(min, el.h + ly * sy);
      // Icons and Shift keep their proportions on the corner handles.
      if (sx && sy && (ev.shiftKey || el.type === "icon")) {
        if (w / h > ratio) h = w / ratio; else w = h * ratio;
      }
      // Keep the opposite side where it is.
      const ox = ((w - el.w) / 2) * sx;
      const oy = ((h - el.h) / 2) * sy;
      const cx = el.x + el.w / 2 + ox * cos - oy * sin;
      const cy = el.y + el.h / 2 + ox * sin + oy * cos;
      setReadout(`${Math.round(w)} × ${Math.round(h)}`);
      store().patchElements([el.id], { x: Math.round(cx - w / 2), y: Math.round(cy - h / 2), w: Math.round(w), h: Math.round(h) }, false);
    });
  };

  /** Scale several elements, text included, from the opposite corner. */
  const startScale = (e: React.PointerEvent, els: DeckElement[], sx: number, sy: number) => {
    e.stopPropagation();
    e.preventDefault();
    const box = bounds(els);
    const ax = sx > 0 ? box.x : box.x + box.w;
    const ay = sy > 0 ? box.y : box.y + box.h;
    const was = new Map(els.map((x) => [x.id, x]));
    let began = false;
    track(e, (ev) => {
      if (!began) { began = true; store().checkpoint(); }
      const p = toSlide(ev);
      const k = Math.max(0.1, Math.min(6, Math.max(((p.x - ax) * sx) / box.w, ((p.y - ay) * sy) / box.h)));
      setReadout(`${Math.round(k * 100)}%`);
      store().patchElements([...was.keys()], (now) => {
        const o = was.get(now.id)!;
        return {
          x: Math.round(ax + (o.x - ax) * k), y: Math.round(ay + (o.y - ay) * k), w: Math.max(2, Math.round(o.w * k)), h: Math.max(2, Math.round(o.h * k)),
          ...("size" in o && { size: Math.max(6, Math.round(o.size * k * 10) / 10) }), ...("radius" in o && o.radius && { radius: Math.round(o.radius * k) }),
        };
      }, false);
    });
  };

  const startRotate = (e: React.PointerEvent, el: DeckElement) => {
    e.stopPropagation();
    e.preventDefault();
    const cx = el.x + el.w / 2;
    const cy = el.y + el.h / 2;
    let began = false;
    track(e, (ev) => {
      if (!began) { began = true; store().checkpoint(); }
      const p = toSlide(ev);
      let deg = (Math.atan2(p.y - cy, p.x - cx) * 180) / Math.PI + 90;
      const near = Math.round(deg / 15) * 15;
      if (ev.shiftKey || Math.abs(deg - near) < 3) deg = near;
      deg = Math.round(((deg % 360) + 360) % 360);
      setReadout(`${deg}°`);
      store().patchElements([el.id], { rotation: deg }, false);
    });
  };

  const startMarquee = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    const from = toSlide(e);
    const keep = e.shiftKey ? store().selected : [];
    store().select(keep);
    track(e, (ev) => {
      const p = toSlide(ev);
      const r = { x: Math.min(p.x, from.x), y: Math.min(p.y, from.y), w: Math.abs(p.x - from.x), h: Math.abs(p.y - from.y) };
      setMarquee(r);
      const hit = slide.elements.filter((x) => !x.locked && x.x < r.x + r.w && x.x + x.w > r.x && x.y < r.y + r.h && x.y + x.h > r.y);
      store().select([...new Set([...keep, ...expandGroups(slide.elements, hit.map((x) => x.id))])]);
    }, () => setMarquee(null));
  };

  if (!slide) return <div ref={wrap} className="flex-1" />;
  const only = selected.length === 1 ? slide.elements.find((x) => x.id === selected[0]) : undefined;
  const px = 1 / scale; // one screen pixel in slide units
  const many = selected.length > 1 ? slide.elements.filter((x) => selected.includes(x.id) && !x.locked) : [];
  const frame = many.length > 1 ? bounds(many) : null;

  return (
    <div
      ref={wrap}
      className="relative min-h-0 flex-1 overflow-auto bg-muted/60 dark:bg-black/40"
      onPointerDown={startMarquee}
      onContextMenu={(e) => {
        e.preventDefault();
        onContextMenu({ x: e.clientX, y: e.clientY }, false);
      }}
      onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setDropping(true); } }}
      onDragLeave={() => setDropping(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDropping(false);
        const files = [...e.dataTransfer.files].filter((f) => f.type.startsWith("image/"));
        if (files.length) onDropFiles(files, toSlide(e));
      }}
    >
      <div className="flex min-h-full min-w-fit items-center justify-center p-7">
        <div className="relative shrink-0 shadow-2xl shadow-black/20 ring-1 ring-black/10" style={{ width: SLIDE_W * scale, height: SLIDE_H * scale }}>
          <div
            ref={stage}
            data-testid="stage"
            style={{ position: "absolute", width: SLIDE_W, height: SLIDE_H, transform: `scale(${scale})`, transformOrigin: "0 0", fontFamily: theme.fontFamily, color: palette.text }}
          >
            <div key={slide.id} className="deck-slide-enter absolute inset-0 overflow-hidden">
              <SlideBackdrop slide={slide} palette={palette} theme={theme} />
              {slide.elements.map((el) => {
                const isEditing = editing === el.id;
                return (
                  <div
                    key={el.id}
                    data-element={el.id}
                    style={{ ...elementBox(el), cursor: painting ? "copy" : isEditing ? "text" : el.locked ? "default" : "move", touchAction: "none" }}
                    className={selected.includes(el.id) ? undefined : "deck-hover"}
                    onPointerDown={(e) => { if (!isEditing) startMove(e, el); else e.stopPropagation(); }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      if (el.locked) return;
                      if ((hasText(el) && !(el.type === "shape" && el.shape === "line")) || el.type === "table") store().setEditing(el.id);
                      if (el.type === "image") onReplaceImage(el.id);
                      if (el.type === "chart") onEditChart(el.id);
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (!selected.includes(el.id)) store().select(expandGroups(slide.elements, [el.id]));
                      onContextMenu({ x: e.clientX, y: e.clientY }, true);
                    }}
                  >
                    <ElementView el={el} palette={palette} interactive hideText={isEditing} />
                    {isEditing && hasText(el) && <TextEditor el={el} palette={palette} />}
                    {isEditing && el.type === "table" && <TableEditor el={el} palette={palette} />}
                  </div>
                );
              })}
              <SlideFooter slide={slide} palette={palette} />
              {gridlines && <div className="pointer-events-none absolute inset-0" style={{ backgroundImage: "linear-gradient(to right, rgba(59,130,246,.28) 1px, transparent 1px), linear-gradient(to bottom, rgba(59,130,246,.28) 1px, transparent 1px)", backgroundSize: "40px 40px" }} />}
            </div>

            {/* Numbers that are not the user's own yet */}
            {slide.elements.map((el) => el.type === "chart" && el.origin ? (
              <button key={el.id} type="button" onPointerDown={(e) => e.stopPropagation()} onClick={() => onEditChart(el.id)}
                className="flex items-center gap-1 rounded-full bg-amber-400 font-semibold text-black shadow-md hover:bg-amber-300"
                style={{ position: "absolute", left: el.x + el.w, top: el.y + 4 * px, transform: "translate(-100%, 0)", fontSize: 12 * px, padding: `${4 * px}px ${10 * px}px`, gap: 5 * px }}>
                <PencilLine size={12 * px} />{el.origin === "sample" ? "Sample data. Add yours" : "Numbers from AI. Check them"}
              </button>
            ) : null)}

            {/* Selection, drawn above the slide and never clipped */}
            {slide.elements.filter((x) => selected.includes(x.id)).map((el) => (
              <div key={el.id} style={{ ...elementBox(el), opacity: 1, pointerEvents: "none", outline: `${1.5 * px}px ${el.locked ? "dashed" : "solid"} ${BLUE}` }}>
                {only && !el.locked && !editing && (
                  <>
                    {HANDLES.filter((h) => !(el.type === "shape" && el.shape === "line" && h.sy)).map((h) => (
                      <div
                        key={`${h.sx}${h.sy}`}
                        data-handle={`${h.sx},${h.sy}`}
                        onPointerDown={(e) => startResize(e, el, h.sx, h.sy)}
                        style={{
                          position: "absolute", left: `${(h.sx + 1) * 50}%`, top: `${(h.sy + 1) * 50}%`, width: 11 * px, height: 11 * px,
                          margin: -5.5 * px, background: "#fff", border: `${1.5 * px}px solid ${BLUE}`, borderRadius: h.sx && h.sy ? "50%" : 3 * px,
                          cursor: h.cur, pointerEvents: "auto", touchAction: "none",
                        }}
                      />
                    ))}
                    <div
                      data-handle="rotate"
                      onPointerDown={(e) => startRotate(e, el)}
                      style={{
                        // Move inside when there is no room above the slide.
                        position: "absolute", left: "50%", ...(el.y < 40 ? { bottom: -34 * px } : { top: -34 * px }), width: 22 * px, height: 22 * px, marginLeft: -11 * px,
                        borderRadius: "50%", background: "#fff", border: `${1.5 * px}px solid ${BLUE}`, color: BLUE, cursor: "grab",
                        display: "flex", alignItems: "center", justifyContent: "center", pointerEvents: "auto", touchAction: "none",
                      }}
                    >
                      <RotateCw size={12 * px} />
                    </div>
                  </>
                )}
              </div>
            ))}

            {frame && !editing && (
              <div data-frame style={{ position: "absolute", left: frame.x - 6 * px, top: frame.y - 6 * px, width: frame.w + 12 * px, height: frame.h + 12 * px, border: `${1.5 * px}px dashed ${BLUE}`, pointerEvents: "none" }}>
                {HANDLES.filter((h) => h.sx && h.sy).map((h) => (
                  <div key={`${h.sx}${h.sy}`} data-scale={`${h.sx},${h.sy}`} onPointerDown={(e) => startScale(e, many, h.sx, h.sy)}
                    style={{ position: "absolute", left: `${(h.sx + 1) * 50}%`, top: `${(h.sy + 1) * 50}%`, width: 12 * px, height: 12 * px, margin: -6 * px, background: "#fff", border: `${1.5 * px}px solid ${BLUE}`, borderRadius: "50%", cursor: h.cur, pointerEvents: "auto", touchAction: "none" }} />
                ))}
              </div>
            )}

            {guides.map((g, i) => (
              <div key={i} style={{
                position: "absolute", background: "#f43f5e", pointerEvents: "none",
                ...(g.axis === "x" ? { left: g.at, top: 0, width: px, height: SLIDE_H } : { top: g.at, left: 0, height: px, width: SLIDE_W }),
              }} />
            ))}
            {marquee && (
              <div style={{ position: "absolute", left: marquee.x, top: marquee.y, width: marquee.w, height: marquee.h, border: `${px}px solid ${BLUE}`, background: "rgba(59,130,246,.12)", pointerEvents: "none" }} />
            )}
          </div>
          {dropping && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded bg-blue-500/20 text-lg font-semibold text-blue-700 ring-4 ring-blue-500 dark:text-blue-200">
              Drop to add image
            </div>
          )}
        </div>
      </div>
      {readout && <div className="pointer-events-none fixed bottom-20 left-1/2 rounded-md bg-black/80 px-2.5 py-1 text-xs tabular-nums text-white">{readout}</div>}
    </div>
  );
};
