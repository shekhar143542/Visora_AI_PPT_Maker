"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import type { Theme } from "@/lib/types";
import { getPalette } from "@/lib/deck/palette";
import { makeImage, makeText } from "@/lib/deck/layouts";
import { hasText, SLIDE_H, SLIDE_W, type DeckSlide } from "@/lib/deck/types";
import { uploadImage } from "@/lib/deck/upload";
import { useDeckStore } from "@/store/useDeckStore";
import { Canvas } from "./Canvas";
import { ImageDialog } from "./ImageDialog";
import { Inspector } from "./Inspector";
import { Present } from "./Present";
import { SlideRail } from "./SlideRail";
import { boxStyle, Toolbar } from "./Toolbar";
import { TopBar, type SaveState } from "./TopBar";

interface Props {
  title: string;
  theme: Theme;
  onTheme: (theme: Theme) => void;
  onRename: (title: string) => void;
  /** Must throw when saving fails. */
  onSave: (slides: DeckSlide[]) => Promise<void>;
}

/** Put on the system clipboard so that our own paste can tell objects from ordinary text. */
const CLIP = "visora:objects";
const SAVE_DELAY = 1200;

const useAutosave = (onSave: Props["onSave"]) => {
  const revision = useDeckStore((s) => s.revision);
  const [state, setState] = useState<SaveState>("saved");
  const saved = useRef(0);
  const [session] = useState(() => useDeckStore.getState().session);
  const running = useRef(false);
  const save = useRef(onSave);
  save.current = onSave;

  const flush = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    const pending = () => {
      const s = useDeckStore.getState();
      return s.session === session && s.revision !== saved.current;
    };
    try {
      // Keep going until the newest change is stored, one request at a time.
      while (pending()) {
        const { revision: r, slides } = useDeckStore.getState();
        setState("saving");
        await save.current(slides);
        saved.current = r;
      }
      setState("saved");
    } catch (e) {
      console.error("Saving failed", e);
      setState("error");
    } finally {
      running.current = false;
    }
  }, [session]);

  useEffect(() => {
    if (revision === saved.current) return;
    setState("saving");
    const t = setTimeout(flush, SAVE_DELAY);
    return () => clearTimeout(t);
  }, [revision, flush]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (saved.current !== useDeckStore.getState().revision) {
        flush();
        e.preventDefault();
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      // Leaving the page inside the app: store the last edits.
      if (saved.current !== useDeckStore.getState().revision) flush();
    };
  }, [flush]);
  return { state, flush };
};

const inField = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && (t as HTMLInputElement).type !== "range"));

export const Studio: React.FC<Props> = ({ title, theme, onTheme, onRename, onSave }) => {
  const slides = useDeckStore((s) => s.slides);
  const current = useDeckStore((s) => s.current);
  const slide = slides[current];
  const palette = useMemo(() => getPalette(theme), [theme]);
  const [zoom, setZoom] = useState<number | null>(null);
  const [scale, setScale] = useState(0.5);
  const [picker, setPicker] = useState<{ kind: "new" | "background" } | { kind: "replace"; id: string } | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; on: boolean } | null>(null);
  const [presenting, setPresenting] = useState<number | null>(null);
  const { state, flush } = useAutosave(onSave);
  const blocked = presenting !== null || picker !== null;

  const addImages = useCallback(async (files: File[], at?: { x: number; y: number }) => {
    const id = toast.loading(files.length > 1 ? `Uploading ${files.length} images…` : "Uploading image…");
    try {
      const els = await Promise.all(files.map(async (f, i) => {
        const [src, size] = await Promise.all([
          uploadImage(f, f.name),
          createImageBitmap(f).then((b) => ({ w: b.width, h: b.height })).catch(() => ({ w: 4, h: 3 })),
        ]);
        const k = Math.min(560 / size.w, 420 / size.h);
        const w = size.w * k;
        const h = size.h * k;
        const cx = (at?.x ?? SLIDE_W / 2) + i * 30;
        const cy = (at?.y ?? SLIDE_H / 2) + i * 30;
        return makeImage([cx - w / 2, cy - h / 2, w, h], src, f.name.replace(/\.[^.]+$/, ""), { radius: 0 });
      }));
      useDeckStore.getState().addElements(els);
      toast.dismiss(id);
    } catch (e) {
      toast.error("Image not added", { id, description: e instanceof Error ? e.message : undefined });
    }
  }, []);

  useEffect(() => {
    if (blocked) return;
    const s = useDeckStore.getState;
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      const k = e.key.toLowerCase();
      setMenu(null);
      if (inField(e.target)) return;
      const { selected, slides: all, current: at } = s();
      const run = (fn: () => void) => { e.preventDefault(); fn(); };
      if (mod && k === "z") return run(e.shiftKey ? s().redo : s().undo);
      if (mod && k === "y") return run(s().redo);
      if (mod && k === "s") return run(flush);
      if (mod && k === "a") return run(() => s().select(all[at].elements.filter((x) => !x.locked).map((x) => x.id)));
      if (mod && k === "d") return run(() => (selected.length ? s().duplicateSelected() : s().duplicateSlide(at)));
      if (mod && (k === "b" || k === "i" || k === "u")) {
        const key = k === "b" ? "bold" : k === "i" ? "italic" : "underline";
        const texts = all[at].elements.filter((x) => selected.includes(x.id) && hasText(x));
        if (texts.length) run(() => s().patchElements(texts.map((x) => x.id), boxStyle(k, { [key]: !(texts[0] as unknown as Record<string, boolean>)[key] })));
        return;
      }
      if (mod && k === "]") return run(() => s().arrange(e.shiftKey ? "front" : "forward"));
      if (mod && k === "[") return run(() => s().arrange(e.shiftKey ? "back" : "backward"));
      if (mod) return;
      if (k === "f5") return run(() => setPresenting(e.shiftKey ? at : 0));
      if (k === "escape") return run(() => s().select([]));
      if (k === "delete" || k === "backspace") return run(() => { if (selected.length) s().removeSelected(); });
      if (k === "enter" && selected.length === 1) {
        const el = all[at].elements.find((x) => x.id === selected[0]);
        // Let Enter work normally on focused buttons.
        if (el && !el.locked && (hasText(el) || el.type === "table") && !(e.target instanceof HTMLButtonElement)) run(() => s().setEditing(el.id));
        return;
      }
      if (k.startsWith("arrow")) {
        const n = e.shiftKey ? 10 : 1;
        const dx = k === "arrowleft" ? -n : k === "arrowright" ? n : 0;
        const dy = k === "arrowup" ? -n : k === "arrowdown" ? n : 0;
        if (selected.length) return run(() => s().patchElements(selected, (x) => (x.locked ? {} : { x: x.x + dx, y: x.y + dy }), "nudge"));
        return run(() => s().goTo(at + (dx > 0 || dy > 0 ? 1 : -1)));
      }
      if (k === "pagedown" || k === "pageup") run(() => s().goTo(at + (k === "pagedown" ? 1 : -1)));
    };
    const onCopy = (e: ClipboardEvent) => {
      if (inField(e.target) || !s().selected.length) return;
      s().copy();
      e.clipboardData?.setData("text/plain", CLIP);
      e.preventDefault();
      if (e.type === "cut") s().removeSelected();
    };
    const onPaste = (e: ClipboardEvent) => {
      if (inField(e.target)) return;
      const files = [...(e.clipboardData?.files ?? [])].filter((f) => f.type.startsWith("image/"));
      const text = e.clipboardData?.getData("text/plain") ?? "";
      if (text === CLIP) s().paste();
      else if (files.length) addImages(files);
      else if (text.trim()) s().addElements([makeText([240, 260, 800, 200], text.trim().slice(0, 5000))]);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("copy", onCopy);
    window.addEventListener("cut", onCopy);
    window.addEventListener("paste", onPaste);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("copy", onCopy);
      window.removeEventListener("cut", onCopy);
      window.removeEventListener("paste", onPaste);
    };
  }, [blocked, addImages, flush]);

  // Warm the browser cache so slides do not pop in while presenting.
  useEffect(() => {
    slides.forEach((s) => s.elements.forEach((el) => { if (el.type === "image" && el.src) new Image().src = el.src; }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slides.length]);

  const replacing = picker?.kind === "replace" ? slide?.elements.find((e) => e.id === picker.id) : undefined;
  const pickImage = (src: string, alt: string) => {
    const s = useDeckStore.getState();
    if (picker?.kind === "replace") s.patchElements([picker.id], { src, ...(alt && { alt }) });
    else if (picker?.kind === "background") s.patchSlide(s.current, { background: { dim: 0.35, ...slide?.background, image: src } });
    else s.addElements([makeImage([390, 160, 500, 400], src, alt)]);
  };

  const { copy, paste, duplicateSelected, removeSelected, arrange, clipboard } = useDeckStore.getState();
  const item = "flex w-full items-center justify-between gap-6 rounded px-2.5 py-1.5 text-left hover:bg-accent disabled:opacity-40";
  const menuItems: [string, string, () => void, boolean?][] = menu?.on
    ? [
        ["Copy", "Ctrl+C", copy], ["Paste", "Ctrl+V", paste, !clipboard.length], ["Duplicate", "Ctrl+D", duplicateSelected],
        ["Bring to front", "", () => arrange("front")], ["Send to back", "", () => arrange("back")], ["Delete", "Del", removeSelected],
      ]
    : [
        ["Paste", "Ctrl+V", paste, !clipboard.length],
        ["Duplicate slide", "", () => useDeckStore.getState().duplicateSlide(current)],
        ["Delete slide", "", () => useDeckStore.getState().removeSlide(current), slides.length < 2],
      ];

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-background text-foreground" onPointerDownCapture={(e) => { if (menu && !(e.target as HTMLElement).closest("[data-menu]")) setMenu(null); }}>
      <TopBar title={title} theme={theme} save={state} onRename={onRename} onRetry={flush} onPresent={(from) => setPresenting(from === "start" ? 0 : current)} />
      <Toolbar palette={palette} onImage={() => setPicker({ kind: "new" })} />
      <div className="flex min-h-0 flex-1">
        <SlideRail theme={theme} />
        <main className="flex min-w-0 flex-1 flex-col">
          <Canvas theme={theme} zoom={zoom} onScale={setScale} onReplaceImage={(id) => setPicker({ kind: "replace", id })} onDropFiles={addImages}
            onContextMenu={(at, on) => setMenu({ x: Math.min(at.x, window.innerWidth - 210), y: Math.min(at.y, window.innerHeight - 230), on })} />
          <div className="h-20 shrink-0 border-t bg-background">
            <textarea key={slide?.id} aria-label="Speaker notes" placeholder="Click to add speaker notes" value={slide?.notes ?? ""}
              onChange={(e) => useDeckStore.getState().patchSlide(current, { notes: e.target.value }, `notes:${slide?.id}`)}
              className="h-full w-full resize-none bg-transparent px-4 py-2.5 text-sm outline-none placeholder:text-muted-foreground" />
          </div>
          <footer className="flex h-8 shrink-0 items-center justify-between border-t bg-background px-3 text-xs text-muted-foreground">
            <span className="tabular-nums">Slide {current + 1} of {slides.length}</span>
            <div className="flex items-center gap-1">
              <button type="button" aria-label="Zoom out" className="rounded p-1 hover:bg-accent" onClick={() => setZoom(Math.max(0.2, scale - 0.1))}><Minus className="h-3.5 w-3.5" /></button>
              <input type="range" aria-label="Zoom" min={20} max={200} value={Math.round(scale * 100)} onChange={(e) => setZoom(+e.target.value / 100)} className="w-28 accent-blue-600" />
              <button type="button" aria-label="Zoom in" className="rounded p-1 hover:bg-accent" onClick={() => setZoom(Math.min(2, scale + 0.1))}><Plus className="h-3.5 w-3.5" /></button>
              <span className="w-10 text-right tabular-nums">{Math.round(scale * 100)}%</span>
              <button type="button" className="rounded px-2 py-1 hover:bg-accent" onClick={() => setZoom(null)}>Fit</button>
            </div>
          </footer>
        </main>
        <Inspector theme={theme} palette={palette} onTheme={onTheme} onReplaceImage={(id) => setPicker({ kind: "replace", id })} onBackgroundImage={() => setPicker({ kind: "background" })} />
      </div>
      {menu && (
        <div data-menu role="menu" className="fixed z-50 w-48 rounded-lg border bg-popover p-1 text-sm text-popover-foreground shadow-xl" style={{ left: menu.x, top: menu.y }}>
          {menuItems.map(([label, key, run, off]) => (
            <button key={label} type="button" role="menuitem" disabled={off} className={item} onClick={() => { run(); setMenu(null); }}>{label}<span className="text-xs text-muted-foreground">{key}</span></button>
          ))}
        </div>
      )}
      <ImageDialog open={!!picker} prompt={replacing?.type === "image" ? replacing.alt : undefined} onClose={() => setPicker(null)} onImage={pickImage} />
      {presenting !== null && (
        <Present slides={slides} start={presenting} theme={theme} onClose={(id) => {
          setPresenting(null);
          const i = useDeckStore.getState().slides.findIndex((s) => s.id === id);
          if (i >= 0) useDeckStore.getState().goTo(i);
        }} />
      )}
    </div>
  );
};
