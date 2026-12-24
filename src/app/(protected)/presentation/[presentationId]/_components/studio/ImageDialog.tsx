"use client";

import React, { useRef, useState } from "react";
import { Link2, Loader2, Lock, Sparkles, Upload } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { uploadImage } from "@/lib/deck/upload";
import { usePlan } from "@/components/plan/PlanProvider";
import { generateSlideImage } from "@/actions/chatgpt";

export const ImageDialog: React.FC<{ open: boolean; prompt?: string; onClose: () => void; onImage: (src: string, alt: string) => void }> = ({ open, prompt, onClose, onImage }) => {
  const { can, upgrade } = usePlan();
  const premium = can("images");
  const file = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState("");
  const [idea, setIdea] = useState<string | null>(null);
  const [busy, setBusy] = useState<"upload" | "ai" | null>(null);
  const [error, setError] = useState("");
  const text = idea ?? prompt ?? "";

  const finish = (src: string, alt: string) => {
    onImage(src, alt);
    setUrl("");
    setIdea(null);
    onClose();
  };
  const run = async (kind: "upload" | "ai", job: () => Promise<[string, string]>) => {
    setBusy(kind);
    setError("");
    try {
      finish(...(await job()));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o && !busy) { setError(""); setIdea(null); onClose(); } }}>
      <DialogContent className="sm:max-w-md" onKeyDown={(e) => e.stopPropagation()}>
        <DialogHeader>
          <DialogTitle>Add image</DialogTitle>
          <DialogDescription>{premium ? "Upload a picture, paste a link or create one with AI." : "Upload a picture or paste a link."}</DialogDescription>
        </DialogHeader>
        <button type="button" disabled={!!busy} onClick={() => file.current?.click()}
          className="flex h-28 w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed text-sm text-muted-foreground transition hover:border-blue-500 hover:bg-blue-500/5 disabled:opacity-60">
          {busy === "upload" ? <Loader2 className="h-6 w-6 animate-spin" /> : <Upload className="h-6 w-6" />}
          {busy === "upload" ? "Uploading…" : "Choose from your computer"}
        </button>
        <input ref={file} type="file" accept="image/*" hidden onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) run("upload", async () => [await uploadImage(f, f.name), f.name.replace(/\.[^.]+$/, "")]);
        }} />
        <form className="flex gap-2" onSubmit={(e) => {
          e.preventDefault();
          if (/^https?:\/\/\S+$/.test(url.trim())) finish(url.trim(), "");
          else setError("Enter a full link that starts with http:// or https://");
        }}>
          <Input placeholder="Paste an image link" aria-label="Image link" value={url} onChange={(e) => setUrl(e.target.value)} />
          <Button type="submit" variant="outline" disabled={!url.trim() || !!busy}><Link2 className="mr-1.5 h-4 w-4" />Use</Button>
        </form>
        {!premium ? (
          <Button variant="outline" className="w-full" disabled={!!busy} onClick={() => { onClose(); upgrade("Creating images with AI is part of Premium."); }}><Lock className="mr-2 h-4 w-4" />Create with AI in Premium</Button>
        ) : <form className="space-y-2" onSubmit={(e) => {
          e.preventDefault();
          run("ai", async () => {
            const res = await generateSlideImage(text);
            if (!res.data) throw new Error(res.error ?? "The image could not be created.");
            return [res.data, text];
          });
        }}>
          <Input placeholder="Describe an image to create with AI" aria-label="AI image description" value={text} onChange={(e) => setIdea(e.target.value)} />
          <Button type="submit" className="w-full" disabled={!text.trim() || !!busy}>
            {busy === "ai" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
            {busy === "ai" ? "Creating… this can take up to a minute" : "Create with AI"}
          </Button>
        </form>}
        {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      </DialogContent>
    </Dialog>
  );
};
