"use client";

import React from "react";
import {
  AlignCenter, AlignJustify, AlignLeft, AlignRight, AlignVerticalJustifyCenter, AlignVerticalJustifyEnd, AlignVerticalJustifyStart,
  BarChart3, Baseline, Bold, ChevronDown, Copy, ImagePlus, Italic, List, LayoutGrid, ListOrdered, Minus, Paintbrush, PaintBucket, Plus, Shapes, Smile, Square,
  Strikethrough, Table2, Trash2, Type, Underline, Video,
} from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { hasText, type ChartKind, type DeckElement, type TextStyle } from "@/lib/deck/types";
import { makeIcon, makeShape, makeTable, makeText } from "@/lib/deck/layouts";
import { resolveColor, type Palette } from "@/lib/deck/palette";
import { ICONS } from "@/components/deck/icons";
import { SHAPES, shapePath } from "@/components/deck/shapes";
import { useDeckStore, type ElementPatch } from "@/store/useDeckStore";
import { AiPanel } from "./AiPanel";
import { CHART_TYPES } from "./ChartDialog";
import { formatSelection } from "./richText";
import { ColorPicker, Divider, NumberField, selectCls, Tool } from "./ui";

export const FONTS = ["Inter", "DM Sans", "Poppins", "Montserrat", "Roboto", "Manrope", "Outfit", "Sora", "Urbanist", "Lexend", "Figtree", "Plus Jakarta Sans", "Space Grotesk", "Archivo", "Libre Franklin", "Bricolage Grotesque", "Playfair Display", "Fraunces", "Lora", "Merriweather", "Cormorant Garamond", "DM Serif Display", "Newsreader", "Bitter", "Crimson Pro", "JetBrains Mono", "Georgia", "Arial", "Courier New"];

const TEXT_PRESETS = [
  { label: "Title", cls: "text-xl font-bold", make: () => makeText([80, 80, 1120, 70], "", { size: 48, bold: true, lineHeight: 1.15, placeholder: "Title" }) },
  { label: "Heading", cls: "text-base font-semibold", make: () => makeText([80, 180, 700, 46], "", { size: 32, bold: true, lineHeight: 1.2, placeholder: "Heading" }) },
  { label: "Body text", cls: "text-sm", make: () => makeText([80, 250, 700, 120], "", { size: 22, lineHeight: 1.5, placeholder: "Start typing" }) },
  { label: "Bulleted list", cls: "text-sm", make: () => makeText([80, 250, 700, 160], "", { size: 22, lineHeight: 1.6, list: "bullet", placeholder: "List item" }) },
  { label: "Caption", cls: "text-xs text-muted-foreground", make: () => makeText([80, 600, 500, 30], "", { size: 16, color: "muted", placeholder: "Caption" }) },
];

export interface InsertHandlers {
  onImage: () => void;
  onVideo: () => void;
  onChart: (t: { kind: ChartKind; stacked?: boolean; smooth?: boolean }) => void;
  onPalette: () => void;
}

const InsertTools: React.FC<InsertHandlers> = ({ onImage, onVideo, onChart, onPalette }) => {
  const add = (el: DeckElement, edit = false) => {
    const s = useDeckStore.getState();
    s.addElements([el]);
    if (edit) s.setEditing(el.id);
  };
  const label = "hidden xl:inline text-xs";
  return (
    <>
      <Tool label="Insert a block ( / )" onClick={onPalette}><LayoutGrid /><span className={label}>Blocks</span></Tool>
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Tool label="Add text"><Type /><span className={label}>Text</span><ChevronDown className="!h-3 !w-3 opacity-50" /></Tool></DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-44" onCloseAutoFocus={(e) => e.preventDefault()}>
          {TEXT_PRESETS.map((p) => <DropdownMenuItem key={p.label} className={p.cls} onSelect={() => setTimeout(() => add(p.make(), true), 0)}>{p.label}</DropdownMenuItem>)}
        </DropdownMenuContent>
      </DropdownMenu>
      <Tool label="Add image" onClick={onImage}><ImagePlus /><span className={label}>Image</span></Tool>
      <Tool label="Add video" onClick={onVideo}><Video /></Tool>
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Tool label="Add shape"><Shapes /><span className={label}>Shape</span><ChevronDown className="!h-3 !w-3 opacity-50" /></Tool></DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="grid w-56 grid-cols-5 gap-1 p-2">
          {SHAPES.map(({ shape, label: l }) => (
            <DropdownMenuItem key={shape} title={l} aria-label={l} className="flex aspect-square items-center justify-center p-0"
              onSelect={() => add(shape === "line" ? makeShape([440, 350, 400, 20], "line", { strokeWidth: 4 }) : makeShape(shape === "round" || shape === "rect" || shape === "arrow" ? [500, 270, 280, 170] : [540, 260, 200, 200], shape))}>
              {shape === "line" ? <Minus className="h-5 w-5" /> : <svg width="22" height="22" viewBox="-1 -1 24 24"><path d={shapePath(shape, 22, shape === "round" || shape === "rect" ? 16 : 22, 5)} fill="currentColor" opacity=".75" /></svg>}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <Popover>
        <PopoverTrigger asChild><Tool label="Add icon"><Smile /><span className={label}>Icon</span></Tool></PopoverTrigger>
        <PopoverContent align="start" className="grid max-h-72 w-72 grid-cols-7 gap-1 overflow-y-auto p-2">
          {Object.entries(ICONS).map(([name, Icon]) => (
            <button key={name} type="button" title={name} aria-label={name} className="flex aspect-square items-center justify-center rounded-md hover:bg-accent"
              onClick={() => add(makeIcon([590, 310, 100, 100], name))}><Icon className="h-5 w-5" /></button>
          ))}
        </PopoverContent>
      </Popover>
      <TablePicker onPick={(r, c) => add(makeTable([140, 200, 1000, Math.min(420, r * 60)], Array.from({ length: r }, (_, i) => Array.from({ length: c }, (_, k) => (i ? "" : `Column ${k + 1}`)))))} label={label} />
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Tool label="Add chart"><BarChart3 /><span className={label}>Chart</span><ChevronDown className="!h-3 !w-3 opacity-50" /></Tool></DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          {CHART_TYPES.map((t) => <DropdownMenuItem key={t.label} className="gap-2" onSelect={() => setTimeout(() => onChart(t), 0)}><t.icon className="h-4 w-4" />{t.label}</DropdownMenuItem>)}
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
};

const TablePicker: React.FC<{ onPick: (rows: number, cols: number) => void; label: string }> = ({ onPick, label }) => {
  const [open, setOpen] = React.useState(false);
  const [over, setOver] = React.useState([3, 3]);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild><Tool label="Add table"><Table2 /><span className={label}>Table</span></Tool></PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-3">
        <div className="grid grid-cols-6 gap-1">
          {Array.from({ length: 48 }, (_, i) => {
            const r = Math.floor(i / 6) + 1;
            const c = (i % 6) + 1;
            const on = r <= over[0] && c <= over[1];
            return <button key={i} type="button" aria-label={`${r} rows by ${c} columns`} onPointerEnter={() => setOver([r, c])} onFocus={() => setOver([r, c])}
              onClick={() => { onPick(r, c); setOpen(false); }} className={`h-5 w-5 rounded-sm border ${on ? "border-blue-500 bg-blue-500/30" : "hover:border-blue-400"}`} />;
          })}
        </div>
        <p className="mt-2 text-center text-xs text-muted-foreground">{over[0]} × {over[1]}</p>
      </PopoverContent>
    </Popover>
  );
};

type Toggle = "bold" | "italic" | "underline" | "strike";
const RUN_KEY = { bold: "b", italic: "i", underline: "u", strike: "s" } as const;

/** Setting a style for the whole box clears that style from individual words. */
export const boxStyle = (key: "b" | "i" | "u" | "s" | "c", patch: ElementPatch) => (el: DeckElement): ElementPatch =>
  hasText(el) ? { ...patch, paras: el.paras.map((p) => p.map((r) => { const n = { ...r }; delete n[key]; return n; })) } : {};

export const Toolbar: React.FC<InsertHandlers & { palette: Palette; title: string }> = ({ palette, title, ...insert }) => {
  const slide = useDeckStore((s) => s.slides[s.current]);
  const selected = useDeckStore((s) => s.selected);
  const editing = useDeckStore((s) => s.editing);
  const painting = useDeckStore((s) => !!s.styleClip);
  const { patchElements, removeSelected, duplicateSelected, setEditing } = useDeckStore.getState();
  const els = slide?.elements.filter((e) => selected.includes(e.id)) ?? [];
  const texts = els.filter(hasText);
  const t = texts[0] as TextStyle | undefined;
  const fills = els.filter((e) => e.type === "shape" || e.type === "icon");
  const ids = texts.map((e) => e.id);

  const toggle = (k: Toggle, command: Parameters<typeof formatSelection>[0]) => {
    if (editing && formatSelection(command)) return;
    // The editor shows its own copy of the text, so leave it before restyling the whole box.
    if (editing) setEditing(null);
    patchElements(ids, boxStyle(RUN_KEY[k], { [k]: !t?.[k] }));
    if (editing) setTimeout(() => setEditing(editing), 0);
  };
  const set = (patch: ElementPatch, key?: string) => patchElements(ids, patch, key);
  const paint = (c: string) => {
    if (editing && formatSelection("foreColor", resolveColor(c, palette))) return;
    if (editing) setEditing(null);
    patchElements(ids, boxStyle("c", { color: c }), "text-color");
  };

  return (
    <div className="flex h-11 shrink-0 items-center gap-0.5 overflow-x-auto border-b bg-background px-3" role="toolbar" aria-label="Editing tools">
      <AiPanel title={title} />
      <Divider />
      <InsertTools {...insert} />
      {els.length > 0 && <Divider />}
      {t && (
        <>
          <select aria-label="Font" className={`${selectCls} w-32`} value={t.font?.split(",")[0].replace(/['"]/g, "") ?? ""} onChange={(e) => set({ font: e.target.value === "heading" ? "heading" : e.target.value ? `'${e.target.value}', sans-serif` : undefined })}>
            <option value="">Body font</option>
            <option value="heading">Heading font</option>
            {FONTS.map((f) => <option key={f} style={{ fontFamily: f }}>{f}</option>)}
          </select>
          <Tool label="Smaller text" onClick={() => patchElements(ids, (e) => ({ size: Math.max(6, (e as TextStyle & DeckElement).size - 2) }), "size")}><Minus /></Tool>
          <NumberField label="Font size" hideLabel min={6} max={300} value={t.size} onChange={(size) => set({ size }, "size")} className="w-12 shrink-0" />
          <Tool label="Larger text" onClick={() => patchElements(ids, (e) => ({ size: Math.min(300, (e as TextStyle & DeckElement).size + 2) }), "size")}><Plus /></Tool>
          <Divider />
          <Tool label="Bold (Ctrl+B)" active={t.bold} onClick={() => toggle("bold", "bold")}><Bold /></Tool>
          <Tool label="Italic (Ctrl+I)" active={t.italic} onClick={() => toggle("italic", "italic")}><Italic /></Tool>
          <Tool label="Underline (Ctrl+U)" active={t.underline} onClick={() => toggle("underline", "underline")}><Underline /></Tool>
          <Tool label="Strikethrough" active={t.strike} onClick={() => toggle("strike", "strikeThrough")}><Strikethrough /></Tool>
          <ColorPicker label="Text colour" value={t.color} palette={palette} onPick={paint}><Baseline className="!h-3.5 !w-3.5" /></ColorPicker>
          <Divider />
          {([["left", AlignLeft], ["center", AlignCenter], ["right", AlignRight]] as const).map(([a, Icon]) => (
            <Tool key={a} label={`Align text ${a}`} active={(t.align ?? "left") === a} onClick={() => set({ align: a })}><Icon /></Tool>
          ))}
          {([["top", AlignVerticalJustifyStart], ["middle", AlignVerticalJustifyCenter], ["bottom", AlignVerticalJustifyEnd]] as const).map(([v, Icon]) => (
            <Tool key={v} label={`Text at the ${v}`} active={(t.valign ?? "top") === v} onClick={() => set({ valign: v })}><Icon /></Tool>
          ))}
          <Tool label="Bulleted list" active={t.list === "bullet"} onClick={() => set({ list: t.list === "bullet" ? "none" : "bullet" })}><List /></Tool>
          <Tool label="Numbered list" active={t.list === "number"} onClick={() => set({ list: t.list === "number" ? "none" : "number" })}><ListOrdered /></Tool>
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Tool label="Line spacing"><AlignJustify /></Tool></DropdownMenuTrigger>
            <DropdownMenuContent>
              {[1, 1.15, 1.35, 1.5, 1.75, 2].map((n) => <DropdownMenuItem key={n} className={t.lineHeight === n ? "font-semibold" : ""} onSelect={() => set({ lineHeight: n })}>{n}</DropdownMenuItem>)}
            </DropdownMenuContent>
          </DropdownMenu>
        </>
      )}
      {fills.length > 0 && (
        <>
          <Divider />
          <ColorPicker label="Fill colour" allowNone={fills[0].type === "shape"} palette={palette} value={fills[0].type === "shape" ? fills[0].fill : fills[0].type === "icon" ? fills[0].color : undefined}
            onPick={(c) => patchElements(fills.map((e) => e.id), (e) => (e.type === "icon" ? (c === "none" ? {} : { color: c }) : { fill: c }), "fill")}><PaintBucket className="!h-3.5 !w-3.5" /></ColorPicker>
          {fills[0].type === "shape" && fills[0].shape !== "line" && (
            <ColorPicker label="Outline colour" allowNone palette={palette} value={fills[0].stroke ?? "none"}
              onPick={(c) => patchElements(fills.map((e) => e.id), (e) => (e.type === "shape" ? { stroke: c === "none" ? undefined : c, strokeWidth: e.strokeWidth || 2 } : {}), "stroke")}><Square className="!h-3.5 !w-3.5" /></ColorPicker>
          )}
        </>
      )}
      {els.length > 0 && (
        <>
          <Divider />
          <Tool label="Copy style to another object" active={painting} onClick={() => { const st = useDeckStore.getState(); if (painting) st.clearStyle(); else st.copyStyle(); }}><Paintbrush /></Tool>
          <Tool label="Duplicate (Ctrl+D)" onClick={duplicateSelected}><Copy /></Tool>
          <Tool label="Delete" onClick={removeSelected} className="hover:text-red-600"><Trash2 /></Tool>
        </>
      )}
    </div>
  );
};
