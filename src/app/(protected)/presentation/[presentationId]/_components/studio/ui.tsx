"use client";

import React from "react";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { THEME_TOKENS, resolveColor, type Palette } from "@/lib/deck/palette";
import type { DeckColor } from "@/lib/deck/types";

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string; active?: boolean };

/** Toolbar button. It never takes focus, so a text selection on the slide survives the click. */
export const Tool = React.forwardRef<HTMLButtonElement, BtnProps>(({ label, active, className, children, ...props }, ref) => (
  <button
    ref={ref}
    type="button"
    title={label}
    aria-label={label}
    aria-pressed={active}
    onMouseDown={(e) => e.preventDefault()}
    {...props}
    className={cn(
      "inline-flex h-8 min-w-8 shrink-0 items-center justify-center gap-1.5 rounded-md px-1.5 text-sm text-foreground/80 transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:pointer-events-none disabled:opacity-35 [&_svg]:h-4 [&_svg]:w-4",
      active && "bg-blue-500/15 text-blue-600 hover:bg-blue-500/20 dark:text-blue-400",
      className
    )}
  >
    {children}
  </button>
));
Tool.displayName = "Tool";

export const Divider = () => <span className="mx-1 h-5 w-px shrink-0 bg-border" />;

const SWATCHES = [
  "#000000", "#374151", "#6b7280", "#d1d5db", "#ffffff", "#ef4444", "#f97316", "#f59e0b",
  "#22c55e", "#14b8a6", "#0ea5e9", "#3b82f6", "#6366f1", "#a855f7", "#ec4899", "#f43f5e",
];

export const ColorPicker: React.FC<{
  label: string; value?: DeckColor; palette: Palette; allowNone?: boolean; onPick: (c: DeckColor) => void; children: React.ReactNode;
}> = ({ label, value, palette, allowNone, onPick, children }) => {
  const swatch = (c: DeckColor, name: string) => (
    <button
      key={c}
      type="button"
      title={name}
      aria-label={name}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => onPick(c)}
      className={cn("h-6 w-6 rounded-full border border-black/15 transition-transform hover:scale-110 dark:border-white/20", value === c && "ring-2 ring-blue-500 ring-offset-2 ring-offset-popover")}
      style={{ background: resolveColor(c, palette) }}
    />
  );
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Tool label={label}>
          <span className="flex flex-col items-center gap-[3px]">
            {children}
            <span className="h-[3px] w-4 rounded-full border border-black/10" style={{ background: value ? resolveColor(value, palette) : palette.text }} />
          </span>
        </Tool>
      </PopoverTrigger>
      <PopoverContent className="w-60 space-y-3 p-3" onOpenAutoFocus={(e) => e.preventDefault()} onCloseAutoFocus={(e) => e.preventDefault()}>
        <div>
          <p className="mb-2 text-xs font-medium text-muted-foreground">Theme colours</p>
          <div className="flex flex-wrap gap-2">{THEME_TOKENS.map((t) => swatch(t.token, t.label))}</div>
        </div>
        <div>
          <p className="mb-2 text-xs font-medium text-muted-foreground">Standard colours</p>
          <div className="grid grid-cols-8 gap-1.5">{SWATCHES.map((c) => swatch(c, c))}</div>
        </div>
        <div className="flex items-center gap-2">
          <label className="flex flex-1 cursor-pointer items-center gap-2 rounded-md border px-2 py-1.5 text-xs">
            <input
              type="color"
              className="h-5 w-7 cursor-pointer bg-transparent"
              value={value ? resolveColor(value, palette).slice(0, 7).padEnd(7, "0") : "#000000"}
              onChange={(e) => onPick(e.target.value)}
            />
            Custom
          </label>
          {allowNone && (
            <button type="button" className="rounded-md border px-2.5 py-2 text-xs hover:bg-accent" onClick={() => onPick("none")}>None</button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
};

export const Row: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex min-h-8 items-center justify-between gap-3">
    <span className="text-xs text-muted-foreground">{label}</span>
    <div className="flex items-center gap-1">{children}</div>
  </div>
);

export const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section className="space-y-2.5 border-b px-4 py-4 last:border-b-0">
    <h3 className="text-xs font-semibold uppercase tracking-wide text-foreground/70">{title}</h3>
    {children}
  </section>
);

/** Number box that lets you clear it while typing and applies valid values at once. */
export const NumberField: React.FC<{
  label: string; value: number; min?: number; max?: number; onChange: (n: number) => void; className?: string; hideLabel?: boolean;
}> = ({ label, value, min = -9999, max = 9999, onChange, className, hideLabel }) => {
  const [draft, setDraft] = React.useState<string | null>(null);
  return (
    <label className={cn("flex items-center gap-1.5 rounded-md border bg-background px-2 text-xs focus-within:ring-2 focus-within:ring-blue-500", className)}>
      {!hideLabel && <span className="text-muted-foreground">{label}</span>}
      <input
        aria-label={label}
        type="number"
        min={min}
        max={max}
        value={draft ?? Math.round(value)}
        onChange={(e) => {
          setDraft(e.target.value);
          const n = e.target.valueAsNumber;
          if (Number.isFinite(n) && n >= min && n <= max) onChange(n);
        }}
        onBlur={() => setDraft(null)}
        className="h-7 w-full min-w-0 bg-transparent tabular-nums outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
      />
    </label>
  );
};

export const selectCls = "h-8 rounded-md border bg-background px-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-blue-500";
