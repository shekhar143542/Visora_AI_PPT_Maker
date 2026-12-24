"use client";

import React, { useState } from "react";
import { DatabaseZap, Loader2, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Shown when the account cannot be read. Sending people to sign in again would only bring them back here. */
export const ConnectionProblem: React.FC<{ title?: string; text?: string }> = ({ title = "Visora can’t reach your account right now", text = "You are still signed in and your presentations are safe. This is usually a short connection problem." }) => {
  const [busy, setBusy] = useState(false);
  return (
    <main className="flex min-h-screen w-full items-center justify-center px-6">
      <div className="max-w-md text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400"><DatabaseZap className="h-6 w-6" /></span>
        <h1 className="mt-5 text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{text}</p>
        <Button className="mt-6 h-11 gap-2 rounded-xl px-5" disabled={busy} onClick={() => { setBusy(true); window.location.reload(); }}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCw className="h-4 w-4" />}Try again</Button>
      </div>
    </main>
  );
};
