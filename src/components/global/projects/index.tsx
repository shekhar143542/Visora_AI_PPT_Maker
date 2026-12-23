"use client";

import React, { useEffect, useMemo, useState } from "react";
import { LayoutGrid, List, Search, X } from "lucide-react";
import ProjectCard, { originOf, type ProjectItem } from "@/components/global/project-card";
import { cn } from "@/lib/utils";

const FILTERS = [["all", "All"], ["ai", "AI generated"], ["template", "Templates"], ["imported", "Imported"]] as const;
const SORTS = { edited: "Last edited", created: "Newest", name: "Name A-Z" };

const Projects = ({ projects }: { projects: ProjectItem[] }) => {
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>("all");
  const [sort, setSort] = useState<keyof typeof SORTS>("edited");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [q, setQ] = useState("");
  // Remembered per browser. Read after mounting so the server and browser agree on the first paint.
  useEffect(() => { if (localStorage.getItem("projects-view") === "list") setView("list"); }, []);
  const change = (v: "grid" | "list") => { setView(v); localStorage.setItem("projects-view", v); };

  const shown = useMemo(() => projects
    .filter((p) => (filter === "all" || originOf(p) === filter) && p.title.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => (sort === "name" ? a.title.localeCompare(b.title) : sort === "created" ? b.createdAt.localeCompare(a.createdAt) : b.updatedAt.localeCompare(a.updatedAt))), [projects, filter, sort, q]);

  const iconBtn = (v: "grid" | "list", label: string, Icon: typeof List) => (
    <button type="button" aria-label={label} aria-pressed={view === v} onClick={() => change(v)} className={cn("rounded-lg p-2 text-muted-foreground transition hover:text-foreground", view === v && "bg-background text-foreground shadow-sm")}><Icon className="h-4 w-4" /></button>
  );
  return (
    <section aria-labelledby="projects-title">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <h2 id="projects-title" className="mr-auto text-lg font-semibold tracking-tight">Your presentations <span className="ml-1 text-sm font-normal text-muted-foreground">{projects.length}</span></h2>
        <label className="flex h-9 items-center gap-2 rounded-xl border bg-background px-3 focus-within:ring-2 focus-within:ring-blue-500"><Search className="h-3.5 w-3.5 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Filter by name" placeholder="Filter by name" className="w-32 bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
          {q && <button type="button" aria-label="Clear" onClick={() => setQ("")}><X className="h-3.5 w-3.5 text-muted-foreground" /></button>}</label>
        <select aria-label="Sort by" value={sort} onChange={(e) => setSort(e.target.value as keyof typeof SORTS)} className="h-9 rounded-xl border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-blue-500">{Object.entries(SORTS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <div className="flex rounded-xl bg-muted p-0.5">{iconBtn("grid", "Grid view", LayoutGrid)}{iconBtn("list", "List view", List)}</div>
      </div>
      <div className="mb-5 flex flex-wrap gap-1.5" role="group" aria-label="Filter by type">
        {FILTERS.map(([k, l]) => {
          const n = k === "all" ? projects.length : projects.filter((p) => originOf(p) === k).length;
          return n || k === "all" ? <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)} className={cn("rounded-full border px-3 py-1.5 text-xs font-medium text-muted-foreground transition hover:border-foreground/40 hover:text-foreground", filter === k && "border-transparent bg-foreground text-background hover:text-background")}>{l} <span className="opacity-60">{n}</span></button> : null;
        })}
      </div>
      {shown.length ? (
        <div className={view === "grid" ? "grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4" : "divide-y overflow-hidden rounded-2xl border"}>
          {shown.map((p) => <ProjectCard key={p.id} project={p} view={view} />)}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed py-16 text-center"><p className="font-medium">No presentations match</p><button type="button" className="mt-2 text-sm text-blue-600 hover:underline dark:text-blue-400" onClick={() => { setQ(""); setFilter("all"); }}>Clear filters</button></div>
      )}
    </section>
  );
};

export default Projects;
