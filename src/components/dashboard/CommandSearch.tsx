"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, LayoutTemplate, Plus, Search, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { usePlan } from "@/components/plan/PlanProvider";
import { LIMIT_MESSAGE } from "@/lib/plan";
import { searchTemplates } from "@/lib/templates";
import { cn } from "@/lib/utils";

export type ProjectName = { id: string; title: string };
type Hit = { key: string; label: string; hint: string; icon: typeof FileText; to: string };

/** Search across presentations, templates and pages. Opens with Ctrl+K or Cmd+K. */
export const CommandSearch: React.FC<{ projects: ProjectName[] }> = ({ projects }) => {
  const router = useRouter();
  const { canCreate, upgrade } = usePlan();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const [mac, setMac] = useState(false);

  useEffect(() => {
    setMac(/Mac|iPhone|iPad/.test(navigator.platform));
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const groups = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const has = (t: string) => words.every((w) => t.toLowerCase().includes(w));
    const list: { name: string; hits: Hit[] }[] = [
      { name: "Presentations", hits: projects.filter((p) => has(p.title)).slice(0, 6).map((p) => ({ key: p.id, label: p.title, hint: "Open", icon: FileText, to: `/presentation/${p.id}` })) },
      { name: "Templates", hits: searchTemplates(q).slice(0, words.length ? 6 : 3).map((t) => ({ key: t.id, label: t.name, hint: t.category, icon: LayoutTemplate, to: `/templates/${t.id}` })) },
      { name: "Go to", hits: [
        { key: "new", label: "New presentation", hint: "", icon: Plus, to: "/create-page" }, { key: "all", label: "Browse all templates", hint: "", icon: LayoutTemplate, to: "/templates" },
        { key: "trash", label: "Trash", hint: "", icon: Trash2, to: "/trash" },
      ].filter((h) => has(h.label)) },
    ];
    return list.filter((g) => g.hits.length);
  }, [q, projects]);
  const flat = groups.flatMap((g) => g.hits);
  const go = (h?: Hit) => {
    if (!h) return;
    setOpen(false);
    setQ("");
    if (h.key === "new" && !canCreate) upgrade(LIMIT_MESSAGE.created);
    else router.push(h.to);
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="flex h-10 w-full min-w-0 max-w-md flex-1 items-center gap-2.5 rounded-xl border bg-muted/40 px-3.5 text-sm text-muted-foreground transition hover:border-foreground/25 hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
        <Search className="h-4 w-4 shrink-0" /><span className="truncate"><span className="sm:hidden">Search</span><span className="hidden sm:inline">Search presentations and templates</span></span>
        <kbd className="ml-auto hidden rounded-md border bg-background px-1.5 py-0.5 font-sans text-[11px] sm:inline">{mac ? "⌘" : "Ctrl"} K</kbd>
      </button>
      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setQ(""); }}>
        <DialogContent className="top-[18%] max-w-xl translate-y-0 gap-0 overflow-hidden rounded-2xl p-0" onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setAt((i) => Math.min(i + 1, flat.length - 1)); }
          if (e.key === "ArrowUp") { e.preventDefault(); setAt((i) => Math.max(i - 1, 0)); }
          if (e.key === "Enter") { e.preventDefault(); go(flat[at]); }
        }}>
          <DialogTitle className="sr-only">Search</DialogTitle>
          <div className="flex items-center gap-3 border-b px-5 pr-12"><Search className="h-4 w-4 text-muted-foreground" />
            <input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setAt(0); }} aria-label="Search" placeholder="What are you looking for?" className="h-14 w-full bg-transparent text-base outline-none placeholder:text-muted-foreground" /></div>
          <div className="max-h-[52vh] overflow-y-auto p-2" role="listbox" aria-label="Results">
            {groups.map((g) => (
              <div key={g.name} className="pb-1"><p className="px-3 pb-1 pt-2.5 text-xs font-medium text-muted-foreground">{g.name}</p>
                {g.hits.map((h) => { const i = flat.indexOf(h); return (
                  <button key={h.key} type="button" role="option" aria-selected={i === at} onMouseMove={() => setAt(i)} onClick={() => go(h)} className={cn("flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm", i === at && "bg-accent")}>
                    <h.icon className="h-4 w-4 shrink-0 text-muted-foreground" /><span className="truncate">{h.label}</span><span className="ml-auto text-xs text-muted-foreground">{h.hint}</span></button>); })}
              </div>
            ))}
            {!flat.length && <p className="py-10 text-center text-sm text-muted-foreground">Nothing found for “{q}”.</p>}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};
