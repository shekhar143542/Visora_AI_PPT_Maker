"use client";

import React, { useEffect, useState } from "react";
import { Check, Copy, ExternalLink, Link2, Link2Off, Loader2, Mail, MessageCircle, Share2 } from "lucide-react";
import { toast } from "sonner";
import { shareReport, stopSharing, type SharedItem } from "@/actions/share";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { Report } from "@/lib/critic/report";
import { timeAgo } from "@/lib/utils";

const addressOf = (id: string) => `${window.location.origin}/r/${id}`;
const copy = async (id: string) => {
  try { await navigator.clipboard.writeText(addressOf(id)); return true; } catch { toast.error("The link could not be copied. Select it and copy it by hand."); return false; }
};
const isLocal = () => /^(localhost|127\.|\[::1\])/.test(window.location.host);

export const ShareButton: React.FC<{ title: string; make: (tick: (done: number, total: number) => void) => Promise<Report> }> = ({ title, make }) => {
  const [open, setOpen] = useState(false);
  const [progress, setProgress] = useState<[number, number] | null>(null);
  const [id, setId] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [local, setLocal] = useState(false);
  useEffect(() => setLocal(isLocal()), []);
  const busy = !!progress;

  const create = async () => {
    setError(""); setProgress([0, 1]);
    try {
      const res = await shareReport(await make((d, t) => setProgress([d, t])));
      if (!res.id) throw new Error(res.error);
      setId(res.id);
    } catch (e) {
      setError((e instanceof Error && e.message) || "The report could not be shared. Please try again.");
    } finally { setProgress(null); }
  };
  const doCopy = async () => { if (await copy(id)) { setCopied(true); setTimeout(() => setCopied(false), 2000); } };
  const stop = async () => {
    const res = await stopSharing(id).catch(() => ({ error: "The link could not be switched off. Please try again." }));
    if (res.error) { setError(res.error); return; }
    setId(""); setOpen(false); toast.success("The link no longer works");
  };
  const link = id && addressOf(id);
  const message = `Review of “${title}”: ${link}`;
  return (
    <>
      <Button variant="outline" className="h-11 gap-2 rounded-xl px-5" onClick={() => { setError(""); setOpen(true); }}><Share2 className="h-4 w-4" />Share report</Button>
      <Dialog open={open} onOpenChange={(o) => { if (!busy) setOpen(o); }}>
        <DialogContent className="gap-0 rounded-2xl sm:max-w-lg">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-400"><Link2 className="h-5 w-5" /></span>
          <DialogTitle className="mt-4 text-xl tracking-tight">{id ? "Your report is ready to share" : "Share this report"}</DialogTitle>
          <DialogDescription className="mt-1.5 text-[15px] leading-relaxed">{id ? "Anyone with this link can read it, on a phone or a computer. They don’t need an account." : "This makes a page with your score, every problem and pictures of your slides. Anyone who has the link can see it. Your speaker notes are not included."}</DialogDescription>
          {id ? (
            <div className="mt-5 min-w-0 space-y-4">
              <div className="flex gap-2"><input readOnly value={link} aria-label="Link to the report" onFocus={(e) => e.target.select()} className="h-11 min-w-0 flex-1 rounded-xl border bg-muted px-3 text-sm outline-none focus:ring-2 focus:ring-blue-500" />
                <Button className="h-11 w-28 gap-2 rounded-xl bg-blue-600 text-white hover:bg-blue-700" onClick={doCopy}>{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copied ? "Copied" : "Copy"}</Button></div>
              <div className="grid grid-cols-3 gap-2">
                <Button asChild variant="outline" className="h-10 gap-2 rounded-xl"><a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer"><MessageCircle className="h-4 w-4" />WhatsApp</a></Button>
                <Button asChild variant="outline" className="h-10 gap-2 rounded-xl"><a href={`mailto:?subject=${encodeURIComponent(`Review of “${title}”`)}&body=${encodeURIComponent(message)}`}><Mail className="h-4 w-4" />Email</a></Button>
                <Button asChild variant="outline" className="h-10 gap-2 rounded-xl"><a href={link} target="_blank" rel="noopener"><ExternalLink className="h-4 w-4" />Open</a></Button>
              </div>
              {local && <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-3 text-sm">You are running Visora on your own computer, so this link opens only here. To send the report now, open it and choose Save as PDF. Links made on your live website work for everyone.</p>}
              <button type="button" onClick={stop} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"><Link2Off className="h-3.5 w-3.5" />Stop sharing</button>
            </div>
          ) : (
            <Button disabled={busy} onClick={create} className="mt-5 h-11 gap-2 rounded-xl bg-blue-600 text-white hover:bg-blue-700">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />}{busy ? `Preparing pictures, ${progress[0]} of ${progress[1]}` : "Create link"}</Button>
          )}
          {error && <p role="alert" className="mt-4 text-sm text-red-600 dark:text-red-400">{error}</p>}
        </DialogContent>
      </Dialog>
    </>
  );
};

export const SharedList: React.FC<{ initial: SharedItem[] }> = ({ initial }) => {
  const [items, setItems] = useState(initial);
  const [busy, setBusy] = useState("");
  if (!items.length) return null;
  const stop = async (id: string) => {
    setBusy(id);
    const res = await stopSharing(id).catch(() => ({ error: "The link could not be switched off. Please try again." }));
    setBusy("");
    if (res.error) { toast.error(res.error); return; }
    setItems((l) => l.filter((x) => x.id !== id));
    toast.success("The link no longer works");
  };
  return (
    <section aria-labelledby="shared-title">
      <h2 id="shared-title" className="mb-3 text-lg font-semibold tracking-tight">Reports you are sharing</h2>
      <ul className="divide-y overflow-hidden rounded-2xl border bg-card">{items.map((r) => (
        <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3">
          <a href={`/r/${r.id}`} target="_blank" rel="noopener" className="min-w-0 flex-1 basis-48 truncate text-sm font-medium underline-offset-4 hover:underline">{r.title}</a>
          <span className="shrink-0 text-xs text-muted-foreground" suppressHydrationWarning>{timeAgo(r.createdAt)}</span>
          <Button variant="ghost" size="sm" className="gap-1.5" onClick={async () => { if (await copy(r.id)) toast.success("Link copied"); }}><Copy className="h-3.5 w-3.5" />Copy link</Button>
          <Button variant="ghost" size="sm" className="gap-1.5" disabled={busy === r.id} onClick={() => stop(r.id)}>{busy === r.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Link2Off className="h-3.5 w-3.5" />}Stop sharing</Button>
        </li>))}</ul>
    </section>
  );
};
