"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, ChevronDown, CloudOff, Download, FileArchive, FileImage, FileText, Globe, Loader2, Play, Presentation, Redo2, SlidersHorizontal, Undo2 } from "lucide-react";
import { toast } from "sonner";
import type { Theme } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { ExportFormat } from "@/lib/deck/export";
import { useDeckStore } from "@/store/useDeckStore";
import { Tool } from "./ui";

export type SaveState = "saved" | "saving" | "error";

const FORMATS: { id: ExportFormat; label: string; hint: string; icon: typeof Globe }[] = [
  { id: "pptx", label: "PowerPoint", hint: "Editable .pptx", icon: Presentation },
  { id: "pdf", label: "PDF", hint: "For sharing and printing", icon: FileText },
  { id: "images", label: "Images", hint: "One PNG per slide", icon: FileImage },
  { id: "html", label: "Web page", hint: "Plays in any browser", icon: Globe },
];

const DownloadMenu: React.FC<{ title: string; theme: Theme }> = ({ title, theme }) => {
  const [busy, setBusy] = useState<string | null>(null);
  const run = async (formats: ExportFormat[]) => {
    setBusy("Preparing…");
    try {
      // Loaded on demand: the export libraries are large.
      const { downloadDeck } = await import("@/lib/deck/export");
      await downloadDeck(formats, useDeckStore.getState().slides, theme, title, (n, total) => setBusy(`${n} / ${total}`));
      toast.success("Download ready");
    } catch (e) {
      console.error("Export failed", e);
      toast.error("Download failed", { description: e instanceof Error ? e.message : undefined });
    } finally {
      setBusy(null);
    }
  };
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" disabled={!!busy} className="gap-1.5">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
          <span className="tabular-nums">{busy ?? "Download"}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        {FORMATS.map(({ id, label, hint, icon: Icon }) => (
          <DropdownMenuItem key={id} onSelect={() => run([id])} className="gap-3 py-2">
            <Icon className="h-4 w-4" /><div><div className="font-medium">{label}</div><div className="text-xs text-muted-foreground">{hint}</div></div>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => run(["pptx", "pdf", "images", "html"])} className="gap-3 py-2"><FileArchive className="h-4 w-4" />All formats (.zip)</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export const TopBar: React.FC<{
  title: string; theme: Theme; save: SaveState; onRename: (title: string) => void; onRetry: () => void; onPresent: (from: "start" | "current") => void;
  view: { label: string; hint?: string; on?: boolean; run: () => void }[];
}> = ({ title, theme, save, onRename, onRetry, onPresent, view }) => {
  const canUndo = useDeckStore((s) => s.past.length > 0);
  const canRedo = useDeckStore((s) => s.future.length > 0);
  const { undo, redo } = useDeckStore.getState();
  const [draft, setDraft] = useState(title);
  useEffect(() => setDraft(title), [title]);
  const rename = () => {
    const t = draft.trim();
    if (t && t !== title) onRename(t); else setDraft(title);
  };
  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b bg-background px-3">
      <Link href="/dashboard" aria-label="Back to projects" title="Back to projects" className="rounded-md p-2 hover:bg-accent"><ArrowLeft className="h-4 w-4" /></Link>
      <input aria-label="Presentation title" value={draft} maxLength={200} onChange={(e) => setDraft(e.target.value)} onBlur={rename}
        onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") setDraft(title); }}
        className="h-8 w-64 min-w-0 truncate rounded-md border border-transparent bg-transparent px-2 text-sm font-semibold outline-none hover:border-border focus:border-blue-500" />
      <div role="status" className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {save === "saving" && <><Loader2 className="h-3.5 w-3.5 animate-spin" />Saving…</>}
        {save === "saved" && <><Check className="h-3.5 w-3.5" />Saved</>}
        {save === "error" && <button type="button" onClick={onRetry} className="flex items-center gap-1.5 text-red-600 hover:underline dark:text-red-400"><CloudOff className="h-3.5 w-3.5" />Not saved. Try again</button>}
      </div>
      <div className="flex-1" />
      <Tool label="Undo (Ctrl+Z)" disabled={!canUndo} onClick={undo}><Undo2 /></Tool>
      <Tool label="Redo (Ctrl+Shift+Z)" disabled={!canRedo} onClick={redo}><Redo2 /></Tool>
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Tool label="View and tools"><SlidersHorizontal /><span className="hidden text-sm lg:inline">View</span></Tool></DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          {view.map((v) => <DropdownMenuItem key={v.label} onSelect={() => setTimeout(v.run, 0)} className="justify-between"><span className="flex items-center gap-2">{v.label}{v.on && <Check className="h-3.5 w-3.5" />}</span><span className="text-xs text-muted-foreground">{v.hint}</span></DropdownMenuItem>)}
        </DropdownMenuContent>
      </DropdownMenu>
      <DownloadMenu title={title} theme={theme} />
      <div className="flex">
        <Button size="sm" className="gap-1.5 rounded-r-none bg-blue-600 text-white hover:bg-blue-700" onClick={() => onPresent("current")}><Play className="h-4 w-4 fill-current" />Present</Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild><Button size="sm" aria-label="Present options" className="rounded-l-none border-l border-white/25 bg-blue-600 px-1.5 text-white hover:bg-blue-700"><ChevronDown className="h-4 w-4" /></Button></DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => onPresent("start")}>From the beginning</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onPresent("current")}>From this slide</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
};
