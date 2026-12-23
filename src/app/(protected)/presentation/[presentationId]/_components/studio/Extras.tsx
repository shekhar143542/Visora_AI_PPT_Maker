"use client";

import React, { useEffect, useState } from "react";
import { Copy, EyeOff, Trash2, X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { SlideView } from "@/components/deck/SlideView";
import { hasText } from "@/lib/deck/types";
import { plainText } from "@/lib/deck/text";
import { videoInfo } from "@/lib/deck/video";
import type { Theme } from "@/lib/types";
import { useDeckStore } from "@/store/useDeckStore";
import { cn } from "@/lib/utils";

/** All slides at once: drag to reorder, double-click to open. */
export const SlideSorter: React.FC<{ theme: Theme; onClose: () => void }> = ({ theme, onClose }) => {
  const slides = useDeckStore((s) => s.slides);
  const current = useDeckStore((s) => s.current);
  const { goTo, moveSlide, removeSlide, duplicateSlide } = useDeckStore.getState();
  const [drag, setDrag] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);
  return (
    <div className="absolute inset-0 z-20 flex flex-col bg-background" role="region" aria-label="Slide sorter">
      <div className="flex items-center justify-between border-b px-5 py-3"><p className="text-sm font-semibold">All slides <span className="font-normal text-muted-foreground">Drag to reorder, double-click to open</span></p>
        <Button size="sm" variant="outline" className="gap-1.5" onClick={onClose}><X className="h-4 w-4" />Close</Button></div>
      <div className="grid flex-1 auto-rows-max grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-6 overflow-y-auto p-6">
        {slides.map((s, i) => (
          <div key={s.id} draggable data-sorter={i} tabIndex={0} aria-label={`Slide ${i + 1}: ${s.slideName}`}
            onDragStart={(e) => { setDrag(i); e.dataTransfer.effectAllowed = "move"; }} onDragEnd={() => { setDrag(null); setOver(null); }}
            onDragOver={(e) => { if (drag !== null) { e.preventDefault(); setOver(i); } }} onDrop={(e) => { e.preventDefault(); if (drag !== null) moveSlide(drag, i); }}
            onClick={() => goTo(i)} onDoubleClick={() => { goTo(i); onClose(); }} onKeyDown={(e) => { if (e.key === "Enter") { goTo(i); onClose(); } }}
            className={cn("group/sort relative cursor-grab rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-blue-500", drag === i && "opacity-40", over === i && drag !== i && (drag! < i ? "after:absolute after:-right-3.5 after:inset-y-0 after:w-1 after:rounded after:bg-blue-600" : "before:absolute before:-left-3.5 before:inset-y-0 before:w-1 before:rounded before:bg-blue-600"))}>
            <SlideView slide={s} theme={theme} className={cn("rounded-lg ring-1 ring-border", i === current && "ring-2 ring-blue-600", s.hidden && "opacity-40")} />
            <div className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground"><span className="tabular-nums">{i + 1}</span>{s.hidden && <EyeOff className="h-3 w-3" />}<span className="truncate">{s.slideName}</span></div>
            <div className="absolute right-1.5 top-1.5 flex gap-1 opacity-0 transition group-hover/sort:opacity-100">
              <button type="button" aria-label={`Duplicate slide ${i + 1}`} className="rounded bg-black/65 p-1.5 text-white" onClick={(e) => { e.stopPropagation(); duplicateSlide(i); }}><Copy className="h-3 w-3" /></button>
              <button type="button" aria-label={`Delete slide ${i + 1}`} disabled={slides.length < 2} className="rounded bg-black/65 p-1.5 text-white disabled:opacity-40" onClick={(e) => { e.stopPropagation(); removeSlide(i); }}><Trash2 className="h-3 w-3" /></button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const FindReplace: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const [find, setFind] = useState("");
  const [to, setTo] = useState("");
  const [exact, setExact] = useState(false);
  const [done, setDone] = useState<string>("");
  const slides = useDeckStore((s) => s.slides);
  const norm = (t: string) => (exact ? t : t.toLowerCase());
  const hits = !find ? [] : slides.flatMap((s, i) => {
    const text = [...s.elements.flatMap((e) => (hasText(e) ? [plainText(e.paras)] : e.type === "table" ? e.cells.flat() : [])), s.notes ?? ""].join("\n");
    const n = norm(text).split(norm(find)).length - 1;
    return n ? [{ i, n, name: s.slideName }] : [];
  });
  const total = hits.reduce((a, h) => a + h.n, 0);
  const field = "h-9 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-blue-500";
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) { setDone(""); onClose(); } }}>
      <DialogContent className="max-w-md" onKeyDown={(e) => { if (e.key !== "Escape") e.stopPropagation(); }}>
        <DialogTitle>Find and replace</DialogTitle>
        <DialogDescription className="sr-only">Search the text of every slide</DialogDescription>
        <input autoFocus aria-label="Find" placeholder="Find" className={field} value={find} onChange={(e) => { setFind(e.target.value); setDone(""); }} />
        <input aria-label="Replace with" placeholder="Replace with" className={field} value={to} onChange={(e) => setTo(e.target.value)} />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-blue-600" checked={exact} onChange={(e) => setExact(e.target.checked)} />Match capital letters</label>
        {find && <div className="max-h-40 overflow-y-auto rounded-md border text-sm">
          {hits.length ? hits.map((h) => <button key={h.i} type="button" onClick={() => useDeckStore.getState().goTo(h.i)} className="flex w-full justify-between px-3 py-1.5 text-left hover:bg-accent"><span className="truncate">Slide {h.i + 1}: {h.name}</span><span className="text-muted-foreground">{h.n}</span></button>) : !done && <p className="px-3 py-2 text-muted-foreground">No matches</p>}
        </div>}
        {done && <p role="status" className="text-sm text-green-700 dark:text-green-400">{done}</p>}
        <Button disabled={!total} onClick={() => { const n = useDeckStore.getState().replaceText(find, to, exact); setDone(`Replaced ${n} ${n === 1 ? "match" : "matches"}.`); }}>{total ? `Replace all (${total})` : "Replace all"}</Button>
      </DialogContent>
    </Dialog>
  );
};

const KEYS: [string, string][] = [
  ["/", "Insert anything"], ["Ctrl C, X, V", "Copy, cut, paste"], ["Ctrl D", "Duplicate"], ["Ctrl Z, Shift Z", "Undo, redo"], ["Ctrl G, Shift G", "Group, ungroup"],
  ["Ctrl A", "Select everything"], ["Ctrl F", "Find and replace"], ["Ctrl B, I, U", "Bold, italic, underline"], ["Ctrl ] and [", "Bring forward, send backward"], ["Arrows", "Move by 1 (Shift: 10)"],
  ["Shift while dragging", "Move straight, keep proportions"], ["Alt while dragging", "Turn off snapping"], ["Enter", "Edit the selected text"], ["F5", "Present from the start"], ["?", "Show this list"],
];
export const Shortcuts: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => (
  <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
    <DialogContent className="max-w-lg">
      <DialogTitle>Keyboard shortcuts</DialogTitle>
      <DialogDescription>On a Mac, use Cmd instead of Ctrl.</DialogDescription>
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">{KEYS.map(([k, v]) => <React.Fragment key={k}><dt><kbd className="rounded border bg-muted px-1.5 py-0.5 font-sans text-xs">{k}</kbd></dt><dd className="text-muted-foreground">{v}</dd></React.Fragment>)}</dl>
    </DialogContent>
  </Dialog>
);

export const VideoDialog: React.FC<{ open: boolean; onClose: () => void; onVideo: (url: string) => void }> = ({ open, onClose, onVideo }) => {
  const [url, setUrl] = useState("");
  const [bad, setBad] = useState(false);
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) { setBad(false); onClose(); } }}>
      <DialogContent className="max-w-md" onKeyDown={(e) => { if (e.key !== "Escape") e.stopPropagation(); }}>
        <DialogTitle>Add a video</DialogTitle>
        <DialogDescription>Paste a YouTube, Vimeo or Loom link. The video plays while you present.</DialogDescription>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (videoInfo(url)) { onVideo(url.trim()); setUrl(""); onClose(); } else setBad(true); }}>
          <input autoFocus aria-label="Video link" aria-invalid={bad} value={url} onChange={(e) => { setUrl(e.target.value); setBad(false); }} placeholder="https://www.youtube.com/watch?v=…" className="h-9 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-blue-500" />
          {bad && <p role="alert" className="text-sm text-red-600 dark:text-red-400">This link is not from YouTube, Vimeo or Loom.</p>}
          <Button type="submit" className="w-full" disabled={!url.trim()}>Add video</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
};
