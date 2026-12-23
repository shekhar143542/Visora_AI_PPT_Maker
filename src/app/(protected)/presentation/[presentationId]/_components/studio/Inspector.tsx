"use client";

import React from "react";
import {
  AlignCenterHorizontal, AlignCenterVertical, AlignEndHorizontal, AlignEndVertical, AlignHorizontalSpaceAround, AlignStartHorizontal, AlignStartVertical,
  AlignVerticalSpaceAround, ArrowDown, ArrowDownToLine, ArrowUp, ArrowUpToLine, Check, ImagePlus, Lock, PaintBucket, Plus, Trash2, Unlock,
} from "lucide-react";
import type { Theme } from "@/lib/types";
import { allThemes } from "@/lib/deck/themes";
import { getPalette, type Palette } from "@/lib/deck/palette";
import type { ChartElement, ChartKind, EntryAnimation, SlideTransition, TableElement } from "@/lib/deck/types";
import { useDeckStore } from "@/store/useDeckStore";
import { cn } from "@/lib/utils";
import { ColorPicker, NumberField, Row, Section, selectCls, Tool } from "./ui";

const Slider: React.FC<{ label: string; value: number; max?: number; onChange: (n: number) => void; suffix?: string }> = ({ label, value, max = 100, onChange, suffix = "%" }) => (
  <Row label={label}>
    <input type="range" aria-label={label} min={0} max={max} value={value} onChange={(e) => onChange(+e.target.value)} className="w-28 accent-blue-600" />
    <span className="w-9 text-right text-xs tabular-nums text-muted-foreground">{value}{suffix}</span>
  </Row>
);

const smallBtn = "inline-flex h-7 items-center gap-1 rounded-md border px-2 text-xs hover:bg-accent disabled:opacity-40";

const TablePanel: React.FC<{ el: TableElement }> = ({ el }) => {
  const patch = useDeckStore((s) => s.patchElements);
  const cols = el.cells[0].length;
  const rowH = el.h / el.cells.length;
  return (
    <Section title="Table">
      <Row label={`Rows (${el.cells.length})`}>
        <button className={smallBtn} onClick={() => patch([el.id], { cells: [...el.cells, Array(cols).fill("")], h: Math.round(el.h + rowH) })}><Plus className="h-3 w-3" />Add</button>
        <button className={smallBtn} disabled={el.cells.length < 2} onClick={() => patch([el.id], { cells: el.cells.slice(0, -1), h: Math.round(el.h - rowH) })}>Remove</button>
      </Row>
      <Row label={`Columns (${cols})`}>
        <button className={smallBtn} onClick={() => patch([el.id], { cells: el.cells.map((r) => [...r, ""]) })}><Plus className="h-3 w-3" />Add</button>
        <button className={smallBtn} disabled={cols < 2} onClick={() => patch([el.id], { cells: el.cells.map((r) => r.slice(0, -1)) })}>Remove</button>
      </Row>
      <Row label="Header row"><input type="checkbox" aria-label="Header row" checked={el.header} onChange={(e) => patch([el.id], { header: e.target.checked })} className="h-4 w-4 accent-blue-600" /></Row>
      <Row label="Text size"><NumberField label="Table text size" hideLabel min={8} max={60} value={el.size} onChange={(size) => patch([el.id], { size }, "tsize")} className="w-16" /></Row>
      <p className="text-xs text-muted-foreground">Double-click the table to edit its cells.</p>
    </Section>
  );
};

const ChartPanel: React.FC<{ el: ChartElement }> = ({ el }) => {
  const patch = useDeckStore((s) => s.patchElements);
  const set = (p: Partial<ChartElement>, key = `chart:${el.id}`) => patch([el.id], p as Record<string, unknown>, key);
  const cell = "h-7 w-full min-w-0 rounded border bg-background px-1.5 text-xs outline-none focus:ring-2 focus:ring-blue-500";
  return (
    <Section title="Chart">
      <Row label="Type">
        <select aria-label="Chart type" className={selectCls} value={el.chart} onChange={(e) => set({ chart: e.target.value as ChartKind })}>
          {["column", "bar", "line", "area", "pie", "doughnut"].map((k) => <option key={k} value={k}>{k[0].toUpperCase() + k.slice(1)}</option>)}
        </select>
      </Row>
      <div className="overflow-x-auto pb-1">
        <div className="grid min-w-fit gap-1" style={{ gridTemplateColumns: `minmax(64px,1fr) repeat(${el.series.length}, minmax(60px,1fr)) 20px` }}>
          <span className="self-center text-[11px] text-muted-foreground">Label</span>
          {el.series.map((s, i) => (
            <input key={i} aria-label={`Series ${i + 1} name`} className={cn(cell, "font-medium")} value={s.name} onChange={(e) => set({ series: el.series.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)) })} />
          ))}
          <span />
          {el.labels.map((l, r) => (
            <React.Fragment key={r}>
              <input aria-label={`Label ${r + 1}`} className={cell} value={l} onChange={(e) => set({ labels: el.labels.map((x, k) => (k === r ? e.target.value : x)) })} />
              {el.series.map((s, i) => (
                <input key={i} aria-label={`${s.name}, ${l}`} type="number" className={cell} defaultValue={s.values[r] ?? 0} onChange={(e) => {
                  const n = e.target.valueAsNumber;
                  if (Number.isFinite(n)) set({ series: el.series.map((x, k) => (k === i ? { ...x, values: el.labels.map((_, q) => (q === r ? n : x.values[q] ?? 0)) } : x)) });
                }} />
              ))}
              <button type="button" aria-label={`Remove ${l}`} disabled={el.labels.length < 2} className="text-muted-foreground hover:text-red-600 disabled:opacity-30"
                onClick={() => set({ labels: el.labels.filter((_, k) => k !== r), series: el.series.map((x) => ({ ...x, values: x.values.filter((_, k) => k !== r) })) }, "")}><Trash2 className="h-3 w-3" /></button>
            </React.Fragment>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <button className={smallBtn} disabled={el.labels.length >= 12} onClick={() => set({ labels: [...el.labels, `Item ${el.labels.length + 1}`], series: el.series.map((s) => ({ ...s, values: [...s.values, 0] })) })}><Plus className="h-3 w-3" />Row</button>
        <button className={smallBtn} disabled={el.series.length >= 4} onClick={() => set({ series: [...el.series, { name: `Series ${el.series.length + 1}`, values: el.labels.map(() => 0) }] })}><Plus className="h-3 w-3" />Series</button>
        <button className={smallBtn} disabled={el.series.length < 2} onClick={() => set({ series: el.series.slice(0, -1) })}>Remove series</button>
      </div>
    </Section>
  );
};

export const Inspector: React.FC<{
  theme: Theme; palette: Palette; onTheme: (t: Theme) => void; onReplaceImage: (id: string) => void; onBackgroundImage: () => void;
}> = ({ theme, palette, onTheme, onReplaceImage, onBackgroundImage }) => {
  const slide = useDeckStore((s) => s.slides[s.current]);
  const current = useDeckStore((s) => s.current);
  const selected = useDeckStore((s) => s.selected);
  const { patchElements, patchSlide, patchAllSlides, align, distribute, arrange } = useDeckStore.getState();
  if (!slide) return <aside className="w-72 shrink-0 border-l bg-background" />;
  const els = slide.elements.filter((e) => selected.includes(e.id));
  const el = els[0];
  const ids = els.map((e) => e.id);
  const bg = slide.background;

  if (el) {
    const locked = els.every((e) => e.locked);
    return (
      <aside className="w-72 shrink-0 overflow-y-auto border-l bg-background" aria-label="Format">
        <Section title={els.length > 1 ? `${els.length} objects` : "Arrange"}>
          <div className="flex flex-wrap gap-0.5">
            <Tool label="Align left" onClick={() => align("left")}><AlignStartVertical /></Tool>
            <Tool label="Align centre" onClick={() => align("center")}><AlignCenterVertical /></Tool>
            <Tool label="Align right" onClick={() => align("right")}><AlignEndVertical /></Tool>
            <Tool label="Align top" onClick={() => align("top")}><AlignStartHorizontal /></Tool>
            <Tool label="Align middle" onClick={() => align("middle")}><AlignCenterHorizontal /></Tool>
            <Tool label="Align bottom" onClick={() => align("bottom")}><AlignEndHorizontal /></Tool>
            {els.length > 2 && <>
              <Tool label="Space evenly across" onClick={() => distribute("x")}><AlignHorizontalSpaceAround /></Tool>
              <Tool label="Space evenly down" onClick={() => distribute("y")}><AlignVerticalSpaceAround /></Tool>
            </>}
          </div>
          <div className="flex gap-0.5">
            <Tool label="Bring to front" onClick={() => arrange("front")}><ArrowUpToLine /></Tool>
            <Tool label="Bring forward" onClick={() => arrange("forward")}><ArrowUp /></Tool>
            <Tool label="Send backward" onClick={() => arrange("backward")}><ArrowDown /></Tool>
            <Tool label="Send to back" onClick={() => arrange("back")}><ArrowDownToLine /></Tool>
            <Tool label={locked ? "Unlock" : "Lock position"} active={locked} onClick={() => patchElements(ids, { locked: !locked })}>{locked ? <Lock /> : <Unlock />}</Tool>
          </div>
        </Section>
        {els.length === 1 && (
          <Section title="Size and position">
            <div className="grid grid-cols-2 gap-2">
              <NumberField label="X" value={el.x} onChange={(x) => patchElements(ids, { x }, "x")} />
              <NumberField label="Y" value={el.y} onChange={(y) => patchElements(ids, { y }, "y")} />
              <NumberField label="W" min={4} value={el.w} onChange={(w) => patchElements(ids, { w }, "w")} />
              <NumberField label="H" min={4} value={el.h} onChange={(h) => patchElements(ids, { h }, "h")} />
              <NumberField label="°" min={0} max={360} value={el.rotation ?? 0} onChange={(rotation) => patchElements(ids, { rotation }, "rot")} />
            </div>
          </Section>
        )}
        {els.length === 1 && el.type === "image" && (
          <Section title="Image">
            <button className={cn(smallBtn, "h-8 w-full justify-center")} onClick={() => onReplaceImage(el.id)}><ImagePlus className="h-3.5 w-3.5" />{el.src ? "Replace image" : "Add image"}</button>
            <Row label="Fit">
              <select aria-label="Image fit" className={selectCls} value={el.fit ?? "cover"} onChange={(e) => patchElements(ids, { fit: e.target.value })}>
                <option value="cover">Fill the frame</option><option value="contain">Show whole image</option>
              </select>
            </Row>
            <Slider label="Rounded corners" value={el.radius ?? 0} max={200} suffix="" onChange={(radius) => patchElements(ids, { radius }, "radius")} />
            <label className="block text-xs text-muted-foreground">Description
              <input className="mt-1 h-8 w-full rounded-md border bg-background px-2 text-foreground outline-none focus:ring-2 focus:ring-blue-500" value={el.alt} onChange={(e) => patchElements(ids, { alt: e.target.value }, "alt")} />
            </label>
          </Section>
        )}
        {els.length === 1 && el.type === "table" && <TablePanel el={el} />}
        {els.length === 1 && el.type === "chart" && <ChartPanel key={`${el.id}-${el.labels.length}-${el.series.length}`} el={el} />}
        <Section title="Appearance">
          <Slider label="Opacity" value={Math.round((el.opacity ?? 1) * 100)} onChange={(n) => patchElements(ids, { opacity: n / 100 }, "opacity")} />
          {el.type === "shape" && el.shape === "round" && <Slider label="Rounded corners" value={el.radius ?? 16} max={200} suffix="" onChange={(radius) => patchElements(ids, { radius }, "radius")} />}
          {el.type === "shape" && <Row label={el.shape === "line" ? "Thickness" : "Outline width"}><NumberField label="Line width" hideLabel min={0} max={60} value={el.strokeWidth ?? (el.shape === "line" ? 3 : 0)} onChange={(strokeWidth) => patchElements(ids, { strokeWidth }, "sw")} className="w-16" /></Row>}
          {(el.type === "shape" || el.type === "image") && <Row label="Shadow"><input type="checkbox" aria-label="Shadow" checked={!!el.shadow} onChange={(e) => patchElements(ids, { shadow: e.target.checked })} className="h-4 w-4 accent-blue-600" /></Row>}
          <Row label="Entrance">
            <select aria-label="Entrance animation" className={selectCls} value={el.animation ?? "none"} onChange={(e) => patchElements(ids, { animation: e.target.value as EntryAnimation })}>
              <option value="none">None</option><option value="fade">Fade in</option><option value="rise">Rise up</option><option value="slide">Slide in</option><option value="zoom">Zoom in</option>
            </select>
          </Row>
        </Section>
      </aside>
    );
  }

  return (
    <aside className="w-72 shrink-0 overflow-y-auto border-l bg-background" aria-label="Slide design">
      <Section title="Slide background">
        <Row label="Colour">
          <ColorPicker label="Background colour" palette={palette} value={bg?.color ?? "bg"} onPick={(color) => patchSlide(current, { background: { ...bg, color } }, "bg")}><PaintBucket className="!h-3.5 !w-3.5" /></ColorPicker>
          <button className={smallBtn} disabled={!bg?.color && !bg?.image} onClick={() => patchSlide(current, { background: undefined })}>Reset</button>
        </Row>
        <Row label="Picture">
          <button className={smallBtn} onClick={onBackgroundImage}><ImagePlus className="h-3 w-3" />{bg?.image ? "Replace" : "Add"}</button>
          {bg?.image && <button className={smallBtn} onClick={() => patchSlide(current, { background: { ...bg, image: undefined } })}>Remove</button>}
        </Row>
        {bg?.image && <Slider label="Darken" value={Math.round((bg.dim ?? 0) * 100)} onChange={(n) => patchSlide(current, { background: { ...bg, dim: n / 100 } }, "dim")} />}
      </Section>
      <Section title="Transition">
        <Row label="Effect">
          <select aria-label="Slide transition" className={selectCls} value={slide.transition ?? "fade"} onChange={(e) => patchSlide(current, { transition: e.target.value as SlideTransition })}>
            <option value="none">None</option><option value="fade">Fade</option><option value="slide">Push</option><option value="zoom">Zoom</option><option value="flip">Flip</option>
          </select>
        </Row>
        <button className={cn(smallBtn, "h-8 w-full justify-center")} onClick={() => patchAllSlides({ transition: slide.transition ?? "fade" })}>Apply to all slides</button>
      </Section>
      <Section title="Theme">
        <div className="grid grid-cols-2 gap-2">
          {allThemes.map((t) => {
            const p = getPalette(t);
            const on = t.name === theme.name;
            return (
              <button key={t.name} type="button" aria-pressed={on} onClick={() => onTheme(t)} className={cn("overflow-hidden rounded-lg border text-left transition hover:-translate-y-0.5 hover:shadow-md", on && "ring-2 ring-blue-600")}>
                <div className="relative h-14 p-2" style={{ background: p.gradient ?? p.bg, color: p.text }}>
                  <div className="text-sm leading-tight" style={{ fontFamily: p.heading.font, fontWeight: p.heading.weight }}>Aa</div>
                  <div className="mt-1.5 flex gap-1"><span className="h-1.5 w-7 rounded-full" style={{ background: p.accent }} /><span className="h-1.5 w-3 rounded-full" style={{ background: p.muted }} /></div>
                  {on && <Check className="absolute right-1.5 top-1.5 h-3.5 w-3.5" />}
                </div>
                <div className="truncate px-2 py-1 text-[11px]">{t.name}</div>
              </button>
            );
          })}
        </div>
      </Section>
    </aside>
  );
};
