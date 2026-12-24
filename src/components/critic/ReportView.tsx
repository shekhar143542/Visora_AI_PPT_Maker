"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Check, CheckCircle2, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import type { Report, ReportSlide } from "@/lib/critic/report";
import { CHECKS } from "@/lib/critic/types";
import { cn } from "@/lib/utils";
import { ICONS, Marks, plural, Problem, Score, verdict } from "./parts";

type Open = (src: string, name: string) => void;

const Picture: React.FC<{ src: string; name: string; caption?: string; onOpen: Open; children?: React.ReactNode }> = ({ src, name, caption, onOpen, children }) => (
  <figure className="min-w-0 break-inside-avoid">
    <button type="button" onClick={() => onOpen(src, name)} aria-label={`Enlarge ${name}`} className="relative block aspect-video w-full overflow-hidden rounded-xl border bg-muted shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src && <img src={src} alt={name} decoding="async" className="h-full w-full object-cover" />}{children}
    </button>
    {caption && <figcaption className="mt-1.5 text-xs font-medium text-muted-foreground">{caption}</figcaption>}
  </figure>
);

const Slide: React.FC<{ s: ReportSlide; onOpen: Open }> = ({ s, onOpen }) => {
  const [active, setActive] = useState<string | null>(null);
  return (
    <li className="report-card rounded-2xl border bg-card p-4 sm:p-6">
      <h3 className="mb-4 flex items-baseline gap-2 text-sm"><span className="shrink-0 text-muted-foreground">{s.label}</span><span className="truncate font-semibold">{s.name}</span></h3>
      <div className="report-pair grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <Picture src={s.picture} name={s.name} caption={s.after ? "Before" : undefined} onOpen={onOpen}><Marks findings={s.findings} active={active} /></Picture>
        {s.findings.length ? <ul className="-mt-2 min-w-0 space-y-1">{s.findings.map((f, n) => <Problem key={f.id} f={f} n={n + 1} shared active={active === f.id} onPoint={setActive} />)}</ul>
          : <p className="flex items-center gap-2 self-start text-sm text-emerald-700 dark:text-emerald-400"><CheckCircle2 className="h-4 w-4" />No problems found</p>}
      </div>
      {s.after && (
        <div className="mt-6 border-t pt-5">
          <h4 className="text-sm font-semibold">Improved version</h4>
          <ul className="mt-2.5 space-y-1.5 text-sm">{s.after.did.map((d) => <li key={d} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />{d}</li>)}</ul>
          <div className={cn("report-after mt-4 grid gap-4 sm:grid-cols-2", s.after.pictures.length > 2 && "lg:grid-cols-3")}>{s.after.pictures.map((p, i) => <Picture key={p} src={p} name={`${s.name}, improved${s.after!.pictures.length > 1 ? ` part ${i + 1}` : ""}`} caption={s.after!.pictures.length > 1 ? `After, part ${i + 1}` : "After"} onOpen={onOpen} />)}</div>
          {s.after.open.length > 0 && <><p className="mt-5 text-xs font-medium text-muted-foreground">Still open</p><ul className="mt-1 grid gap-x-6 lg:grid-cols-2">{s.after.open.map((f) => <Problem key={f.id} f={f} shared />)}</ul></>}
        </div>
      )}
    </li>
  );
};

/** A review for people without an account. It also prints well, which is how it becomes a PDF. */
export const ReportView: React.FC<{ report: Report; date: string }> = ({ report: r, date }) => {
  const [big, setBig] = useState<{ src: string; name: string } | null>(null);
  // Paper is white, whatever the screen looks like.
  useEffect(() => {
    const root = document.documentElement;
    let dark = false;
    const before = () => { dark = root.classList.contains("dark"); root.classList.remove("dark"); };
    const after = () => { if (dark) root.classList.add("dark"); };
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => { window.removeEventListener("beforeprint", before); window.removeEventListener("afterprint", after); };
  }, []);
  const found = [...r.slides.flatMap((s) => s.findings), ...(r.before === undefined ? r.whole : [])];
  const open = [...r.slides.flatMap((s) => (s.after ? s.after.open : s.findings)), ...r.whole];
  const show: Open = (src, name) => src && setBig({ src, name });
  return (
    <div className="report min-h-screen bg-background">
      <header className="border-b print:hidden"><div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 font-semibold tracking-tight"><Image src="/landing/logo.webp" alt="" width={30} height={30} className="rounded-lg" />Visora</Link>
        <Button variant="outline" className="gap-2 rounded-xl" onClick={() => window.print()}><Printer className="h-4 w-4" />Save as PDF</Button>
      </div></header>
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
        <section className="report-top report-card flex flex-col gap-6 rounded-3xl border bg-card p-6 shadow-sm sm:flex-row sm:items-center sm:p-8">
          <Score value={r.score} before={r.before} />
          <div className="min-w-0"><p className="text-sm text-muted-foreground">Presentation review, {date}</p>
            <h1 className="mt-1 break-words text-2xl font-semibold tracking-tight sm:text-3xl">{r.title}</h1>
            <p className="mt-2 text-[15px]">{verdict(r.score)}</p>
            <p className="mt-0.5 text-sm text-muted-foreground">{plural(r.slides.length, "slide")} reviewed. {r.before === undefined ? `${found.length ? plural(found.length, "problem") : "No problems"} found.` : `${plural(r.improved, "slide")} improved, ${open.length ? plural(open.length, "point") : "nothing"} still open.`}</p></div>
        </section>
        <section aria-label="What was checked" className="report-checks grid grid-cols-2 gap-2.5 sm:grid-cols-4">{CHECKS.map((k) => {
          const n = open.filter((f) => f.check === k.id).length, Icon = ICONS[k.id];
          return <div key={k.id} className="break-inside-avoid rounded-2xl border bg-card p-4"><Icon className={cn("h-5 w-5", n ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400")} /><p className="mt-3 text-sm font-semibold leading-snug">{k.label}</p><p className="mt-0.5 text-xs text-muted-foreground">{n ? plural(n, "problem") : "All good"}</p></div>;
        })}</section>
        {r.whole.length > 0 && <section aria-labelledby="whole" className="rounded-2xl border bg-card p-5"><h2 id="whole" className="text-sm font-semibold">The whole presentation</h2><ul className="mt-3 space-y-2">{r.whole.map((f) => <Problem key={f.id} f={f} shared />)}</ul></section>}
        <section aria-label="Slides"><ul className="space-y-5">{r.slides.map((s, i) => <Slide key={i} s={s} onOpen={show} />)}</ul></section>
        <footer className="border-t pt-6 text-sm text-muted-foreground">
          <p>This review was written by AI and can contain mistakes. Check important facts yourself.</p>
          <p className="mt-1">Made with <Link href="/" className="font-medium text-foreground underline underline-offset-4">Visora</Link>, the AI presentation maker.</p>
        </footer>
      </main>
      <Dialog open={!!big} onOpenChange={(o) => { if (!o) setBig(null); }}><DialogContent className="max-w-[min(1200px,94vw)] gap-3 p-4 sm:p-5"><DialogTitle className="truncate pr-8 text-base">{big?.name}</DialogTitle>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {big && <img src={big.src} alt={big.name} className="w-full rounded-xl border" />}</DialogContent></Dialog>
    </div>
  );
};
