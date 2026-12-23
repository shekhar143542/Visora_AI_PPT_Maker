"use client";

import React from "react";
import {
  AlignCenterHorizontal, AlignCenterVertical, AlignEndHorizontal, AlignEndVertical, AlignHorizontalSpaceAround, AlignStartHorizontal, AlignStartVertical,
  AlignVerticalSpaceAround, ArrowDown, ArrowDownToLine, ArrowUp, ArrowUpToLine, BarChart3, Check, Group, ImagePlus, LayoutTemplate, Lock, PaintBucket, Plus, Table2, Ungroup, Unlock,
} from "lucide-react";
import type { Theme } from "@/lib/types";
import { toast } from "sonner";
import { THEME_COLLECTIONS, themesIn } from "@/lib/deck/themes";
import { chartToGrid } from "@/lib/deck/data";
import { LAYOUT_LABELS, makeTable } from "@/lib/deck/layouts";
import { droppedBy, readSpec, relayout } from "@/lib/deck/relayout";
import { LAYOUTS } from "@/lib/deck/spec";
import { cleanLink } from "@/lib/deck/video";
import { chartColors } from "@/components/deck/ChartView";
import { SlideView } from "@/components/deck/SlideView";
import { ThemeDecor } from "@/components/deck/ThemeDecor";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { getPalette, type Palette } from "@/lib/deck/palette";
import type { ChartElement, EntryAnimation, ImageFilter, SlideTransition, TableElement } from "@/lib/deck/types";
import { useDeckStore } from "@/store/useDeckStore";
import { cn } from "@/lib/utils";
import { CHART_TYPES } from "./ChartDialog";
import { ColorPicker, NumberField, Row, Section, selectCls, Tool } from "./ui";

const Slider: React.FC<{ label: string; value: number; max?: number; onChange: (n: number) => void; suffix?: string }> = ({ label, value, max = 100, onChange, suffix = "%" }) => (
  <Row label={label}>
    <input type="range" aria-label={label} min={0} max={max} value={value} onChange={(e) => onChange(+e.target.value)} className="w-28 accent-blue-600" />
    <span className="w-9 text-right text-xs tabular-nums text-muted-foreground">{value}{suffix}</span>
  </Row>
);

const smallBtn = "inline-flex h-7 items-center gap-1 rounded-md border px-2 text-xs hover:bg-accent disabled:opacity-40";

const TablePanel: React.FC<{ el: TableElement; onChart: () => void }> = ({ el, onChart }) => {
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
      <button className={cn(smallBtn, "h-8 w-full justify-center")} onClick={onChart}><BarChart3 className="h-3.5 w-3.5" />Make a chart from this table</button>
      <p className="text-xs text-muted-foreground">Double-click the table to edit its cells.</p>
    </Section>
  );
};

const ChartPanel: React.FC<{ el: ChartElement; palette: Palette; onEdit: () => void }> = ({ el, palette, onEdit }) => {
  const patch = useDeckStore((s) => s.patchElements);
  const set = (p: Partial<ChartElement>, key?: string) => patch([el.id], p as Record<string, unknown>, key);
  const round = el.chart === "pie" || el.chart === "doughnut";
  const names = round ? el.labels : el.series.map((s) => s.name);
  const colors = chartColors(el, palette, names.length);
  const toggle = (key: "hideValues" | "hideLegend" | "hideGrid", label: string) => (
    <Row label={label}><input type="checkbox" aria-label={label} checked={!el[key]} onChange={(e) => set({ [key]: !e.target.checked })} className="h-4 w-4 accent-blue-600" /></Row>
  );
  return (
    <Section title="Chart">
      <button className="flex h-9 w-full items-center justify-center gap-2 rounded-md bg-blue-600 text-sm font-medium text-white hover:bg-blue-700" onClick={onEdit}><Table2 className="h-4 w-4" />Edit data</button>
      <Row label="Type">
        <select aria-label="Chart type" className={selectCls} value={CHART_TYPES.findIndex((t) => t.kind === el.chart && !!t.stacked === !!el.stacked && !!t.smooth === !!el.smooth)}
          onChange={(e) => { const t = CHART_TYPES[+e.target.value]; set({ chart: t.kind, stacked: t.stacked, smooth: t.smooth }); }}>
          {CHART_TYPES.map((t, i) => <option key={t.label} value={i}>{t.label}</option>)}
        </select>
      </Row>
      {toggle("hideValues", "Values")}{toggle("hideLegend", "Legend")}{!round && el.chart !== "radar" && toggle("hideGrid", "Axis and grid")}
      <div>
        <p className="mb-1 text-xs text-muted-foreground">Colours</p>
        <div className="flex flex-wrap gap-1">
          {names.slice(0, 12).map((n, i) => (
            <ColorPicker key={i} label={`Colour of ${n || i + 1}`} palette={palette} value={colors[i]} onPick={(c) => { const next = [...(el.colors ?? colors)]; while (next.length < i) next.push(colors[next.length]); next[i] = c; set({ colors: next }, "chart-color"); }}>
              <span className="h-3.5 w-3.5 rounded" style={{ background: colors[i] }} />
            </ColorPicker>
          ))}
          {el.colors && <button className={smallBtn} onClick={() => set({ colors: undefined })}>Reset</button>}
        </div>
      </div>
      <button className={cn(smallBtn, "h-8 w-full justify-center")} onClick={() => {
        const t = makeTable([el.x, el.y, el.w, el.h], chartToGrid(el).map((r) => r));
        const s = useDeckStore.getState();
        s.patchSlide(s.current, { elements: s.slides[s.current].elements.map((x) => (x.id === el.id ? { ...t, id: el.id } : x)) });
      }}>Turn into a table</button>
    </Section>
  );
};

const FILTER_NAMES: [ImageFilter, string][] = [["none", "None"], ["grayscale", "Black and white"], ["warm", "Warm"], ["cool", "Cool"], ["vivid", "Vivid"], ["fade", "Faded"], ["dark", "Darker"]];

const LinkPanel: React.FC<{ ids: string[]; link?: string }> = ({ ids, link }) => {
  const patch = useDeckStore((s) => s.patchElements);
  const slides = useDeckStore((s) => s.slides);
  const [draft, setDraft] = React.useState(link?.startsWith("slide:") ? "" : link ?? "");
  const [bad, setBad] = React.useState(false);
  const save = () => {
    if (!draft.trim()) { setBad(false); if (link && !link.startsWith("slide:")) patch(ids, { link: undefined }); return; }
    const url = cleanLink(draft);
    setBad(!url);
    if (url && url !== link) { patch(ids, { link: url }); setDraft(url); }
  };
  return (
    <Section title="Link">
      <input aria-label="Web address" aria-invalid={bad} placeholder="Paste a web or email address" value={draft} onChange={(e) => { setDraft(e.target.value); setBad(false); }} onBlur={save} onKeyDown={(e) => { if (e.key === "Enter") save(); }}
        className={cn("h-8 w-full rounded-md border bg-background px-2 text-xs outline-none focus:ring-2 focus:ring-blue-500", bad && "border-red-500")} />
      {bad && <p role="alert" className="text-xs text-red-600 dark:text-red-400">This is not a valid address.</p>}
      <Row label="Or go to slide">
        <select aria-label="Link to slide" className={cn(selectCls, "max-w-36")} value={link?.startsWith("slide:") ? link.slice(6) : ""} onChange={(e) => { setDraft(""); patch(ids, { link: e.target.value ? `slide:${e.target.value}` : undefined }); }}>
          <option value="">None</option>{slides.map((s, i) => <option key={s.id} value={s.id}>{i + 1}. {s.slideName?.slice(0, 30)}</option>)}
        </select>
      </Row>
      <p className="text-xs text-muted-foreground">Links work while presenting and in downloads.</p>
    </Section>
  );
};

const ThemeGrid: React.FC<{ theme: Theme; onTheme: (t: Theme) => void }> = ({ theme, onTheme }) => {
  const [filter, setFilter] = React.useState<string>(() => theme.collection ?? "Classic");
  return (
    <>
      <select aria-label="Theme collection" className={cn(selectCls, "w-full")} value={filter} onChange={(e) => setFilter(e.target.value)}>{THEME_COLLECTIONS.map((c) => <option key={c}>{c}</option>)}</select>
      <div className="grid grid-cols-2 gap-2">
        {themesIn(filter).map((t) => {
          const p = getPalette(t);
          const on = t.name === theme.name;
          return (
            <button key={t.name} type="button" aria-pressed={on} onClick={() => onTheme(t)} className={cn("overflow-hidden rounded-lg border text-left transition hover:-translate-y-0.5 hover:shadow-md", on && "ring-2 ring-blue-600")}>
              <div className="relative h-14 overflow-hidden p-2" style={{ background: p.gradient ?? p.bg, color: p.text }}>
                <ThemeDecor theme={t} palette={p} thumb />
                <div className="relative text-sm leading-tight" style={{ fontFamily: p.heading.font, fontWeight: p.heading.weight }}>Aa</div>
                <div className="relative mt-1.5 flex gap-1"><span className="h-1.5 w-7 rounded-full" style={{ background: p.accent }} /><span className="h-1.5 w-3 rounded-full" style={{ background: p.muted }} /></div>
                {on && <Check className="absolute right-1.5 top-1.5 h-3.5 w-3.5" />}
              </div>
              <div className="truncate px-2 py-1 text-[11px]">{t.name}</div>
            </button>
          );
        })}
      </div>
    </>
  );
};

/** The user's own slide shown in every layout. */
const LayoutSwitcher: React.FC<{ theme: Theme }> = ({ theme }) => {
  const [open, setOpen] = React.useState(false);
  const slide = useDeckStore((s) => s.slides[s.current]);
  const options = React.useMemo(() => {
    if (!open) return [];
    const { spec } = readSpec(slide);
    return LAYOUTS.map((l) => ({ l, slide: relayout(slide, l), lost: droppedBy(spec, l) }));
  }, [open, slide]);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild><button className={cn(smallBtn, "h-9 w-full justify-center text-sm font-medium")}><LayoutTemplate className="h-4 w-4" />Change layout</button></PopoverTrigger>
      <PopoverContent side="left" align="start" className="max-h-[75vh] w-[540px] overflow-y-auto p-4">
        <p className="mb-3 text-sm font-semibold">Same content, another layout</p>
        <div className="grid grid-cols-3 gap-3">
          {options.map(({ l, slide: s, lost }) => (
            <button key={l} type="button" className="group/lay text-left" onClick={() => {
              const st = useDeckStore.getState();
              st.replaceSlide(st.current, s);
              setOpen(false);
              if (lost) toast(`This layout has no room for the ${lost}`, { action: { label: "Undo", onClick: () => useDeckStore.getState().undo() } });
            }}>
              <SlideView slide={s} theme={theme} className={cn("rounded-md ring-1 ring-border transition group-hover/lay:-translate-y-0.5 group-hover/lay:shadow-md group-hover/lay:ring-2 group-hover/lay:ring-blue-500", slide.type === l && "ring-2 ring-blue-600")} />
              <span className="mt-1 block text-xs text-muted-foreground">{LAYOUT_LABELS[l]}{lost && ` (without ${lost})`}</span>
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
};

export const Inspector: React.FC<{
  theme: Theme; palette: Palette; onTheme: (t: Theme) => void; onReplaceImage: (id: string) => void; onBackgroundImage: () => void;
  onEditChart: (id: string) => void; onTableToChart: (id: string) => void;
}> = ({ theme, palette, onTheme, onReplaceImage, onBackgroundImage, onEditChart, onTableToChart }) => {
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
            {els.length > 1 && <Tool label="Group (Ctrl+G)" onClick={() => useDeckStore.getState().group()}><Group /></Tool>}
            {els.some((e) => e.group) && <Tool label="Ungroup (Ctrl+Shift+G)" onClick={() => useDeckStore.getState().ungroup()}><Ungroup /></Tool>}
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
            <Slider label="Rounded corners" value={el.radius ?? 0} max={360} suffix="" onChange={(radius) => patchElements(ids, { radius }, "radius")} />
            {el.src && (el.fit ?? "cover") === "cover" && <>
              <Slider label="Zoom in" value={Math.round(((el.zoom ?? 1) - 1) * 100)} max={200} onChange={(n) => patchElements(ids, { zoom: 1 + n / 100 }, "zoom")} />
              <Slider label="Move across" value={Math.round((el.fx ?? 0.5) * 100)} onChange={(n) => patchElements(ids, { fx: n / 100 }, "fx")} />
              <Slider label="Move down" value={Math.round((el.fy ?? 0.5) * 100)} onChange={(n) => patchElements(ids, { fy: n / 100 }, "fy")} />
            </>}
            <Row label="Filter">
              <select aria-label="Image filter" className={selectCls} value={el.filter ?? "none"} onChange={(e) => patchElements(ids, { filter: e.target.value })}>{FILTER_NAMES.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>
            </Row>
            <label className="block text-xs text-muted-foreground">Description
              <input className="mt-1 h-8 w-full rounded-md border bg-background px-2 text-foreground outline-none focus:ring-2 focus:ring-blue-500" value={el.alt} onChange={(e) => patchElements(ids, { alt: e.target.value }, "alt")} />
            </label>
          </Section>
        )}
        {els.length === 1 && el.type === "table" && <TablePanel el={el} onChart={() => onTableToChart(el.id)} />}
        {els.length === 1 && el.type === "chart" && <ChartPanel el={el} palette={palette} onEdit={() => onEditChart(el.id)} />}
        <Section title="Appearance">
          <Slider label="Opacity" value={Math.round((el.opacity ?? 1) * 100)} onChange={(n) => patchElements(ids, { opacity: n / 100 }, "opacity")} />
          {el.type === "shape" && el.shape === "round" && <Slider label="Rounded corners" value={el.radius ?? 16} max={200} suffix="" onChange={(radius) => patchElements(ids, { radius }, "radius")} />}
          {el.type === "shape" && <Row label={el.shape === "line" ? "Thickness" : "Outline width"}><NumberField label="Line width" hideLabel min={0} max={60} value={el.strokeWidth ?? (el.shape === "line" ? 3 : 0)} onChange={(strokeWidth) => patchElements(ids, { strokeWidth }, "sw")} className="w-16" /></Row>}
          {el.type === "shape" && el.shape === "line" && (
            <Row label="Arrow heads"><select aria-label="Arrow heads" className={selectCls} value={el.arrow ?? ""} onChange={(e) => patchElements(ids, { arrow: e.target.value || undefined })}><option value="">None</option><option value="end">End</option><option value="both">Both ends</option></select></Row>
          )}
          {(el.type === "shape" || el.type === "image") && <Row label="Shadow"><input type="checkbox" aria-label="Shadow" checked={!!el.shadow} onChange={(e) => patchElements(ids, { shadow: e.target.checked })} className="h-4 w-4 accent-blue-600" /></Row>}
          <Row label="Entrance">
            <select aria-label="Entrance animation" className={selectCls} value={el.animation ?? "none"} onChange={(e) => patchElements(ids, { animation: e.target.value as EntryAnimation })}>
              <option value="none">None</option><option value="fade">Fade in</option><option value="rise">Rise up</option><option value="slide">Slide in</option><option value="zoom">Zoom in</option>
            </select>
          </Row>
        </Section>
        {el.type !== "video" && <LinkPanel key={el.id + (el.link ?? "")} ids={ids} link={el.link} />}
      </aside>
    );
  }

  return (
    <aside className="w-72 shrink-0 overflow-y-auto border-l bg-background" aria-label="Slide design">
      <Section title="Layout"><LayoutSwitcher theme={theme} /></Section>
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
      <Section title="Footer">
        <input aria-label="Footer text" placeholder="Footer text" maxLength={120} value={slide.footer?.text ?? ""} onChange={(e) => patchSlide(current, { footer: { ...slide.footer, text: e.target.value || undefined } }, "footer")} className="h-8 w-full rounded-md border bg-background px-2 text-xs outline-none focus:ring-2 focus:ring-blue-500" />
        <Row label="Slide number"><input type="checkbox" aria-label="Slide number" checked={!!slide.footer?.number} onChange={(e) => patchSlide(current, { footer: { ...slide.footer, number: e.target.checked } })} className="h-4 w-4 accent-blue-600" /></Row>
        <button className={cn(smallBtn, "h-8 w-full justify-center")} onClick={() => patchAllSlides({ footer: slide.footer })}>Apply to all slides</button>
      </Section>
      <Section title="Theme"><ThemeGrid theme={theme} onTheme={onTheme} /></Section>
    </aside>
  );
};
