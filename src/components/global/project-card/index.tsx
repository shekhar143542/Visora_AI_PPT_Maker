"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Copy, LayoutTemplate, Loader2, Lock, MoreHorizontal, PencilLine, RotateCcw, Sparkles, SquareArrowOutUpRight, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import type { JsonValue } from "@prisma/client/runtime/library";
import { usePlan } from "@/components/plan/PlanProvider";
import { LIMIT_MESSAGE } from "@/lib/plan";
import { deleteForever, deleteProject, duplicateProject, recoverProject, renameProject } from "@/actions/project";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { themeByName } from "@/lib/deck/themes";
import { cn, timeAgo } from "@/lib/utils";
import ThumbnailPreview from "./thumbnail-preview";

export interface ProjectItem {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  slides: JsonValue;
  themeName: string | null;
  source: string | null;
}

const ORIGIN = {
  imported: { label: "Imported", icon: Upload },
  template: { label: "From template", icon: LayoutTemplate },
  ai: { label: "AI generated", icon: Sparkles },
};
export const originOf = (p: ProjectItem): keyof typeof ORIGIN => (p.source === "imported" || p.source === "template" ? p.source : "ai");
export const slideCount = (p: ProjectItem) => (Array.isArray(p.slides) ? p.slides.length : 0);

const ProjectCard = ({ project: p, view = "grid", trashed = false }: { project: ProjectItem; view?: "grid" | "list"; trashed?: boolean }) => {
  const router = useRouter();
  const plan = usePlan();
  const [active, setActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState<"trash" | "forever" | "rename" | null>(null);
  const [name, setName] = useState(p.title);
  const theme = themeByName(p.themeName);
  const count = slideCount(p);
  const origin = ORIGIN[originOf(p)];
  const href = `/presentation/${p.id}`;

  const run = async (job: () => Promise<{ status: number; error?: string }>, done: string, undo?: () => void) => {
    setBusy(true);
    const res = await job().catch(() => null);
    setBusy(false);
    if (res?.status !== 200) { toast.error(res?.error ?? "Something went wrong. Please try again."); return; }
    setAsk(null);
    plan.reload();
    router.refresh();
    toast.success(done, undo && { action: { label: "Undo", onClick: undo } });
  };
  const restore = () => run(() => recoverProject(p.id), "Presentation restored");
  const rename = () => {
    const next = name.trim();
    if (!next || next === p.title) setAsk(null);
    else run(() => renameProject(p.id, next), "Name changed");
  };

  const meta = (
    <p className="flex items-center gap-1.5 truncate text-xs text-muted-foreground" suppressHydrationWarning>
      <origin.icon className="h-3 w-3 shrink-0" />{origin.label}<span aria-hidden>·</span>{trashed ? "Deleted" : "Edited"} {timeAgo(p.updatedAt)}
    </p>
  );
  const menu = trashed ? (
    <div className="flex shrink-0 gap-1">
      <Button size="icon" variant="ghost" className="h-8 w-8" disabled={busy} aria-label={`Restore ${p.title}`} title="Restore" onClick={restore}><RotateCcw className="h-4 w-4" /></Button>
      <Button size="icon" variant="ghost" className="h-8 w-8 hover:text-red-600" disabled={busy} aria-label={`Delete ${p.title} forever`} title="Delete forever" onClick={() => setAsk("forever")}><Trash2 className="h-4 w-4" /></Button>
    </div>
  ) : (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0 text-muted-foreground" aria-label={`Options for ${p.title}`}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <MoreHorizontal className="h-4 w-4" />}</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44 rounded-xl">
        <DropdownMenuItem className="gap-2" onSelect={() => router.push(href)}><SquareArrowOutUpRight className="h-4 w-4" />Open</DropdownMenuItem>
        <DropdownMenuItem className="gap-2" onSelect={() => { setName(p.title); setTimeout(() => setAsk("rename"), 0); }}><PencilLine className="h-4 w-4" />Rename</DropdownMenuItem>
        <DropdownMenuItem className="gap-2" onSelect={() => (plan.canCreate ? run(() => duplicateProject(p.id), "Copy created") : setTimeout(() => plan.upgrade(LIMIT_MESSAGE.created), 0))}>{plan.canCreate ? <Copy className="h-4 w-4" /> : <Lock className="h-4 w-4" />}Duplicate</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="gap-2 text-red-600 focus:text-red-600 dark:text-red-400" onSelect={() => setTimeout(() => setAsk("trash"), 0)}><Trash2 className="h-4 w-4" />Move to trash</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
  const preview = <ThumbnailPreview slides={p.slides} theme={theme} title={p.title} playing={active && view === "grid"} />;
  const hover = { onPointerEnter: () => setActive(true), onPointerLeave: () => setActive(false), onFocus: () => setActive(true), onBlur: () => setActive(false) };

  return (
    <>
      {view === "grid" ? (
        <motion.article layout="position" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }} className="relative">
          <div {...hover} className={cn("overflow-hidden rounded-2xl border bg-card shadow-sm transition duration-300", !trashed && "hover:-translate-y-1 hover:border-foreground/20 hover:shadow-xl hover:shadow-black/10 dark:hover:shadow-black/50")}>
            {trashed ? <div className="border-b opacity-60 grayscale">{preview}</div> : (
              <Link href={href} aria-label={`Open ${p.title}`} className="relative block border-b outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500">{preview}
                {count > 0 && <span className="absolute right-2.5 top-2.5 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-sm">{count} {count === 1 ? "slide" : "slides"}</span>}
              </Link>
            )}
            <div className="flex items-center justify-between gap-2 py-3 pl-4 pr-2.5"><div className="min-w-0 space-y-1"><h3 className="truncate text-sm font-semibold" title={p.title}>{p.title}</h3>{meta}</div>{menu}</div>
          </div>
        </motion.article>
      ) : (
        <motion.article layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center gap-4 px-3 py-2.5 transition-colors hover:bg-muted/50">
          <Link href={href} className="flex min-w-0 flex-1 items-center gap-4 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
            <span className="w-24 shrink-0 overflow-hidden rounded-lg ring-1 ring-border">{preview}</span>
            <span className="min-w-0 flex-1 space-y-1"><span className="block truncate text-sm font-semibold">{p.title}</span>{meta}</span>
            <span className="hidden w-20 text-sm text-muted-foreground sm:block">{count} {count === 1 ? "slide" : "slides"}</span>
            <span className="hidden w-40 truncate text-sm text-muted-foreground lg:block">{theme.name}</span>
          </Link>{menu}
        </motion.article>
      )}

      <AlertDialog open={ask === "trash" || ask === "forever"} onOpenChange={(o) => { if (!o && !busy) setAsk(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{ask === "forever" ? "Delete forever?" : "Move to trash?"}</AlertDialogTitle>
            <AlertDialogDescription>{ask === "forever" ? `“${p.title}” will be permanently deleted. This cannot be undone.` : `“${p.title}” will move to the trash. You can restore it from there.`}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={busy} className="bg-red-600 text-white hover:bg-red-700" onClick={(e) => {
              e.preventDefault();
              if (ask === "forever") run(() => deleteForever(p.id), "Deleted forever");
              else run(() => deleteProject(p.id), "Moved to trash", restore);
            }}>{busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{ask === "forever" ? "Delete forever" : "Move to trash"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <Dialog open={ask === "rename"} onOpenChange={(o) => { if (!o && !busy) setAsk(null); }}>
        <DialogContent className="max-w-sm"><DialogTitle>Rename presentation</DialogTitle>
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); rename(); }}>
            <Input autoFocus aria-label="Name" maxLength={200} value={name} onChange={(e) => setName(e.target.value)} onFocus={(e) => e.target.select()} />
            <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setAsk(null)}>Cancel</Button><Button type="submit" disabled={busy || !name.trim()}>Save</Button></div>
          </form></DialogContent>
      </Dialog>
    </>
  );
};

export default ProjectCard;
