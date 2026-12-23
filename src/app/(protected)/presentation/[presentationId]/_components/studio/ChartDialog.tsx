"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AreaChart, ArrowLeftRight, BarChart3, BarChartHorizontal, ClipboardPaste, FileSpreadsheet, LineChart, PieChart, Plus, Radar, Trash2, X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ChartView } from "@/components/deck/ChartView";
import { chartToGrid, detectUnits, gridToChart, MAX_ROWS, MAX_SERIES, parseNumber, parseText, readDataFile, transpose, withHeaders, type Grid } from "@/lib/deck/data";
import type { ChartElement, ChartKind } from "@/lib/deck/types";
import type { Palette } from "@/lib/deck/palette";
import { cn } from "@/lib/utils";

export const CHART_TYPES: { label: string; kind: ChartKind; stacked?: boolean; smooth?: boolean; icon: typeof BarChart3 }[] = [
  { label: "Column", kind: "column", icon: BarChart3 }, { label: "Stacked column", kind: "column", stacked: true, icon: BarChart3 },
  { label: "Bar", kind: "bar", icon: BarChartHorizontal }, { label: "Stacked bar", kind: "bar", stacked: true, icon: BarChartHorizontal },
  { label: "Line", kind: "line", icon: LineChart }, { label: "Smooth line", kind: "line", smooth: true, icon: LineChart },
  { label: "Area", kind: "area", icon: AreaChart }, { label: "Stacked area", kind: "area", stacked: true, icon: AreaChart },
  { label: "Pie", kind: "pie", icon: PieChart }, { label: "Doughnut", kind: "doughnut", icon: PieChart }, { label: "Radar", kind: "radar", icon: Radar },
];
export const SAMPLE_GRID: Grid = [["", "Product A", "Product B"], ["Q1", "42", "30"], ["Q2", "55", "38"], ["Q3", "61", "52"], ["Q4", "78", "64"]];
const EMPTY: Grid = Array.from({ length: 6 }, () => Array(3).fill(""));
const HINTS = [["", "e.g. Sales", "e.g. Profit"], ["e.g. January", "120", "45"], ["e.g. February", "150", "60"], ["e.g. March", "170", "72"]];

/** Always leave a little empty space to type into. */
const roomy = (g: Grid): Grid => {
  const cols = Math.min(MAX_SERIES + 1, Math.max(3, g[0]?.length ?? 0));
  const rows = g.map((r) => Array.from({ length: cols }, (_, i) => r[i] ?? ""));
  while (rows.length < 6) rows.push(Array(cols).fill(""));
  return rows;
};

export type ChartDraft = Pick<ChartElement, "chart" | "labels" | "series"> & Partial<ChartElement>;

interface Props {
  open: boolean;
  /** Existing chart, or just the type for a new one. */
  initial: Partial<ChartElement> & { chart: ChartKind };
  /** Data to start from, such as a table. */
  grid?: Grid;
  isNew: boolean;
  palette: Palette;
  onClose: () => void;
  onSave: (chart: ChartDraft) => void;
}

export const ChartDialog: React.FC<Props> = ({ open, initial, grid: seed, isNew, palette, onClose, onSave }) => {
  const [grid, setGrid] = useState<Grid>(EMPTY);
  const [opts, setOpts] = useState<Partial<ChartElement> & { chart: ChartKind }>(initial);
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState("");
  const [over, setOver] = useState(false);
  const table = useRef<HTMLTableElement>(null);
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setGrid(roomy(seed ? withHeaders(seed) : initial.series && initial.labels ? chartToGrid({ labels: initial.labels, series: initial.series }) : EMPTY));
    setOpts(initial);
    setTouched(!!seed);
    setError("");
    // Only when it opens: later renders must not wipe what was typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const data = useMemo(() => gridToChart(grid), [grid]);
  const change = (g: Grid) => { setGrid(g); setTouched(true); setError(""); };
  const setCell = (r: number, c: number, v: string) => change(grid.map((row, i) => (i === r ? row.map((x, k) => (k === c ? v : x)) : row)));
  const replaceAll = (g: Grid) => {
    const next = withHeaders(g);
    change(roomy(next.slice(0, MAX_ROWS + 1)));
    setOpts((o) => ({ ...o, prefix: undefined, suffix: undefined, ...detectUnits(next) }));
    if (next.length - 1 > MAX_ROWS || next[0].length - 1 > MAX_SERIES) setError(`Showing the first ${MAX_ROWS} rows and ${MAX_SERIES} series.`);
  };
  const load = async (f?: File) => {
    if (!f) return;
    try { replaceAll(await readDataFile(f)); } catch (e) { setError(e instanceof Error ? e.message : "This file could not be read."); }
  };
  const focus = (r: number, c: number) => {
    const el = table.current?.querySelector<HTMLInputElement>(`[data-cell="${r}-${c}"]`);
    el?.focus();
    el?.select();
  };
  const onPaste = (e: React.ClipboardEvent, r: number, c: number) => {
    const text = e.clipboardData.getData("text/plain");
    if (!/[\t\n]/.test(text.trim())) return; // One value: let the cell take it.
    e.preventDefault();
    const block = parseText(text);
    const blank = grid.every((row) => row.every((x) => !x.trim()));
    if (blank || (!r && !c)) { replaceAll(block); return; }
    const cols = Math.min(MAX_SERIES + 1, Math.max(grid[0].length, c + block[0].length));
    const rows = Math.min(MAX_ROWS + 1, Math.max(grid.length, r + block.length));
    change(Array.from({ length: rows }, (_, i) => Array.from({ length: cols }, (_, k) => block[i - r]?.[k - c] ?? grid[i]?.[k] ?? "")));
  };
  const onKey = (e: React.KeyboardEvent<HTMLInputElement>, r: number, c: number) => {
    const t = e.currentTarget;
    const go = (dr: number, dc: number) => { e.preventDefault(); focus(r + dr, c + dc); };
    if (e.key === "Enter") {
      if (r === grid.length - 1 && grid.length <= MAX_ROWS) { change([...grid, Array(grid[0].length).fill("")]); setTimeout(() => focus(r + 1, c)); e.preventDefault(); } else go(e.shiftKey ? -1 : 1, 0);
    } else if (e.key === "ArrowDown") go(1, 0);
    else if (e.key === "ArrowUp") go(-1, 0);
    else if (e.key === "ArrowRight" && t.selectionStart === t.value.length) go(0, 1);
    else if (e.key === "ArrowLeft" && t.selectionEnd === 0) go(0, -1);
  };

  const round = opts.chart === "pie" || opts.chart === "doughnut";
  const preview = data && ({ ...opts, ...data, id: "preview", type: "chart", x: 0, y: 0, w: 640, h: 380 } as ChartElement);
  const check = (key: "hideValues" | "hideLegend" | "hideGrid", label: string) => (
    <label key={key} className="flex cursor-pointer items-center gap-2 text-sm">
      <input type="checkbox" className="h-4 w-4 accent-blue-600" checked={!opts[key]} onChange={(e) => setOpts({ ...opts, [key]: !e.target.checked })} />{label}
    </label>
  );
  const field = "h-9 w-full rounded-md border bg-background px-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500";

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="flex max-h-[92vh] max-w-6xl flex-col gap-0 overflow-hidden p-0" onKeyDown={(e) => { if (e.key !== "Escape") e.stopPropagation(); }} onPaste={(e) => e.stopPropagation()} onOpenAutoFocus={(e) => { e.preventDefault(); focus(1, 0); }}>
        <div className="border-b px-6 py-4">
          <DialogTitle>{isNew ? "Create a chart from your data" : "Edit chart data"}</DialogTitle>
          <DialogDescription className="mt-1">Type into the sheet, paste cells from Excel or Google Sheets, or upload a file.</DialogDescription>
        </div>
        <div className="grid min-h-0 flex-1 overflow-y-auto lg:grid-cols-[1.05fr_1fr] lg:overflow-hidden">
          <section className="flex min-h-0 flex-col border-b p-5 lg:border-b-0 lg:border-r">
            <div className="mb-3 flex flex-wrap gap-2">
              <Button size="sm" variant="outline" className="gap-1.5" onClick={() => file.current?.click()}><FileSpreadsheet className="h-4 w-4" />Upload Excel or CSV</Button>
              <Button size="sm" variant="outline" className="gap-1.5" onClick={async () => {
                try {
                  const t = await navigator.clipboard.readText();
                  if (t.trim()) replaceAll(parseText(t)); else setError("The clipboard is empty.");
                } catch { setError("Click a cell and press Ctrl+V (Cmd+V on a Mac) to paste."); }
              }}><ClipboardPaste className="h-4 w-4" />Paste</Button>
              <Button size="sm" variant="outline" className="gap-1.5" onClick={() => change(roomy(transpose(grid.filter((r) => r.some((c) => c)).map((r) => r)).filter((r) => r.some((c) => c))))}><ArrowLeftRight className="h-4 w-4" />Swap rows and columns</Button>
              <Button size="sm" variant="ghost" onClick={() => { change(EMPTY); setTimeout(() => focus(1, 0)); }}>Clear</Button>
              <input ref={file} hidden type="file" accept=".csv,.tsv,.txt,.xlsx,.xls" onChange={(e) => { load(e.target.files?.[0]); e.target.value = ""; }} />
            </div>
            <div
              className={cn("relative min-h-56 flex-1 overflow-auto rounded-lg border", over && "ring-2 ring-blue-500")}
              onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
              onDrop={(e) => { e.preventDefault(); e.stopPropagation(); setOver(false); load(e.dataTransfer.files[0]); }}
            >
              <table ref={table} className="w-full border-separate border-spacing-0 text-sm">
                <tbody>
                  {grid.map((row, r) => (
                    <tr key={r} className="group/row">
                      <td className="sticky left-0 z-[1] w-9 border-b border-r bg-muted text-center text-[11px] text-muted-foreground">
                        {r > 0 && <><span className="group-hover/row:hidden">{r}</span>
                          <button type="button" aria-label={`Delete row ${r}`} className="hidden group-hover/row:inline" onClick={() => change(roomy(grid.filter((_, i) => i !== r)))}><Trash2 className="inline h-3 w-3" /></button></>}
                      </td>
                      {row.map((cell, c) => {
                        const bad = r > 0 && c > 0 && cell.trim() !== "" && parseNumber(cell) === null;
                        return (
                          <td key={c} className={cn("group/cell relative min-w-24 border-b border-r p-0", !r && "bg-muted/60", bad && "bg-red-500/10")}>
                            <input
                              data-cell={`${r}-${c}`} aria-label={!r ? (c ? `Series ${c} name` : "Corner") : c ? `Row ${r}, series ${c}` : `Row ${r} label`}
                              aria-invalid={bad} title={bad ? "Not a number, so it counts as 0" : undefined}
                              value={cell} placeholder={isNew ? HINTS[r]?.[c] : undefined} inputMode={r && c ? "decimal" : undefined}
                              onChange={(e) => setCell(r, c, e.target.value)} onKeyDown={(e) => onKey(e, r, c)} onPaste={(e) => onPaste(e, r, c)}
                              className={cn("h-9 w-full bg-transparent px-2.5 outline-none placeholder:text-muted-foreground/45 focus:shadow-[inset_0_0_0_2px_#3b82f6]", (!r || !c) && "font-medium", r > 0 && c > 0 && "text-right tabular-nums")}
                            />
                            {!r && c > 0 && row.length > 2 && (
                              <button type="button" aria-label={`Delete series ${c}`} className="absolute right-1 top-1/2 hidden -translate-y-1/2 rounded bg-background p-0.5 shadow group-hover/cell:block" onClick={() => change(roomy(grid.map((x) => x.filter((_, k) => k !== c))))}><X className="h-3 w-3" /></button>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
              <Button size="sm" variant="ghost" className="gap-1" disabled={grid.length > MAX_ROWS} onClick={() => setGrid([...grid, Array(grid[0].length).fill("")])}><Plus className="h-3.5 w-3.5" />Row</Button>
              <Button size="sm" variant="ghost" className="gap-1" disabled={grid[0].length > MAX_SERIES || round} onClick={() => setGrid(grid.map((r) => [...r, ""]))}><Plus className="h-3.5 w-3.5" />Column</Button>
              {error && <p role="alert" className="text-red-600 dark:text-red-400">{error}</p>}
              {round && (data?.series.length ?? 0) > 1 && <p className="text-muted-foreground">This chart type uses the first series only.</p>}
            </div>
          </section>

          <section className="space-y-4 p-5 lg:overflow-y-auto">
            <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6" role="radiogroup" aria-label="Chart type">
              {CHART_TYPES.map((t) => {
                const on = opts.chart === t.kind && !!opts.stacked === !!t.stacked && !!opts.smooth === !!t.smooth;
                return (
                  <button key={t.label} type="button" role="radio" aria-checked={on} onClick={() => setOpts({ ...opts, chart: t.kind, stacked: t.stacked, smooth: t.smooth })}
                    className={cn("flex flex-col items-center gap-1 rounded-lg border px-1 py-2 text-center text-[11px] leading-tight transition hover:bg-accent", on && "border-blue-600 bg-blue-500/10 text-blue-700 dark:text-blue-300")}>
                    <t.icon className="h-4 w-4" />{t.label}
                  </button>
                );
              })}
            </div>
            <div className="overflow-hidden rounded-xl border" style={{ background: palette.gradient ?? palette.bg }}>
              {preview ? (
                <div className="p-4"><svg viewBox="0 0 640 380" className="block w-full"><ChartView el={preview} palette={palette} /></svg></div>
              ) : (
                <div className="flex aspect-[640/380] flex-col items-center justify-center gap-2 p-6 text-center text-sm" style={{ color: palette.muted }}>
                  <BarChart3 className="h-8 w-8" strokeWidth={1.4} />Your chart appears here as soon as you add numbers.
                  <button type="button" className="underline underline-offset-4" onClick={() => { setGrid(roomy(SAMPLE_GRID)); setTouched(false); }}>Show me an example</button>
                </div>
              )}
            </div>
            <input aria-label="Chart title" className={field} placeholder="Chart title (optional)" value={opts.title ?? ""} onChange={(e) => setOpts({ ...opts, title: e.target.value || undefined })} />
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5">
              {check("hideValues", "Values")}{check("hideLegend", "Legend")}{!round && opts.chart !== "radar" && check("hideGrid", "Axis and grid")}
              <div className="flex items-center gap-2 text-sm">Units
                <input aria-label="Text before numbers" className={cn(field, "h-8 w-14")} placeholder="$" maxLength={4} value={opts.prefix ?? ""} onChange={(e) => setOpts({ ...opts, prefix: e.target.value || undefined })} />
                <input aria-label="Text after numbers" className={cn(field, "h-8 w-14")} placeholder="%" maxLength={6} value={opts.suffix ?? ""} onChange={(e) => setOpts({ ...opts, suffix: e.target.value || undefined })} />
              </div>
            </div>
          </section>
        </div>
        <div className="flex justify-end gap-2 border-t px-6 py-3.5">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button className="bg-blue-600 text-white hover:bg-blue-700" disabled={!data} onClick={() => {
            if (!data) return;
            const { chart, title, stacked, smooth, hideValues, hideLegend, hideGrid, prefix, suffix } = opts;
            onSave({ chart, title, stacked, smooth, hideValues, hideLegend, hideGrid, prefix, suffix, ...data, origin: touched ? undefined : isNew ? "sample" : initial.origin });
          }}>{isNew ? "Insert chart" : "Save chart"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
