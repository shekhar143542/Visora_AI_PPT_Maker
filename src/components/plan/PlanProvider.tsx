"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Check, Crown, Minus } from "lucide-react";
import { getMyPlan } from "@/actions/user";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { FREE, isFreeTemplate, left, PREMIUM_SLIDES, type Counted, type Plan } from "@/lib/plan";
import { TEMPLATES } from "@/lib/templates";

type PlanContext = Plan & {
  /** False once a free user has created all their presentations. */
  canCreate: boolean;
  left: (what: Counted) => number;
  canUseTemplate: (id: string) => boolean;
  /** Explain what Premium adds. `why` says what the user just tried to do. */
  upgrade: (why?: string) => void;
  /** Read the usage again after something was used. */
  reload: () => void;
};
const Context = createContext<PlanContext | null>(null);

export const usePlan = () => {
  const plan = useContext(Context);
  if (!plan) throw new Error("usePlan needs a PlanProvider above it");
  return plan;
};

const ROWS: [string, string | false, string][] = [
  ["Presentations", `${FREE.created} in total`, "Unlimited"],
  ["Templates", `${FREE.templates.length} of ${TEMPLATES.length}`, `All ${TEMPLATES.length}`],
  ["Slides per AI presentation", `Up to ${FREE.slides}`, `Up to ${PREMIUM_SLIDES}`],
  ["AI pictures per presentation", `Up to ${FREE.pictures}`, "On about half the slides"],
  ["AI outlines", `${FREE.outlines} in total`, "Unlimited"],
  ["AI edits in the editor", `${FREE.aiEdits} in total`, "Unlimited"],
  ["Personalise templates with AI", false, "Included"],
  ["Create single images with AI", false, "Included"],
  ["AI Presentation Critic", false, "Included"],
  ["AI Rehearsal Coach", false, "Included"],
  ["AI Video Maker", false, "Included"],
];

export const PlanProvider: React.FC<{ plan: Plan; children: React.ReactNode }> = ({ plan: initial, children }) => {
  const [plan, setPlan] = useState(initial);
  const [open, setOpen] = useState(false);
  const [why, setWhy] = useState("");
  const path = usePathname();

  const reload = useCallback(() => { getMyPlan().then((p) => { if (p) setPlan(p); }).catch(() => {}); }, []);
  // This provider stays while people move between pages, so the numbers are read again on each page.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (!initial.premium) reload();
  }, [path, initial.premium, reload]);

  const value = useMemo<PlanContext>(() => ({
    ...plan,
    canCreate: left(plan, "created") > 0,
    left: (what) => left(plan, what),
    canUseTemplate: (id) => plan.premium || isFreeTemplate(id),
    upgrade: (reason = "") => { setWhy(reason); setOpen(true); },
    reload,
  }), [plan, reload]);

  return (
    <Context.Provider value={value}>
      {children}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92vh] gap-0 overflow-y-auto rounded-2xl p-0 sm:max-w-lg" onKeyDown={(e) => { if (e.key !== "Escape") e.stopPropagation(); }}>
          <div className="bg-[#0b1024] px-7 pb-6 pt-7 text-white">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300"><Crown className="h-5 w-5" /></span>
            <DialogTitle className="mt-4 text-xl font-semibold tracking-tight">Do more with Premium</DialogTitle>
            <DialogDescription className="mt-1.5 text-[15px] leading-relaxed text-white/75">{why || "Create without limits, with every template and AI tool."}</DialogDescription>
          </div>
          <div className="px-7 py-5">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-muted-foreground"><th className="pb-2 font-medium"><span className="sr-only">Feature</span></th><th className="pb-2 pr-3 font-medium">Free</th><th className="pb-2 font-medium text-foreground">Premium</th></tr></thead>
              <tbody>{ROWS.map(([name, free, premium]) => (
                <tr key={name} className="border-t align-top"><td className="py-2.5 pr-3">{name}</td><td className="py-2.5 pr-3 text-muted-foreground">{free || <Minus className="h-4 w-4" aria-label="Not included" />}</td>
                  <td className="py-2.5 font-medium"><span className="flex gap-1.5"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />{premium}</span></td></tr>
              ))}</tbody>
            </table>
            <p className="mt-4 rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">Premium cannot be bought online yet. Everything you have made stays yours to open, edit and download.</p>
            <Button className="mt-4 h-10 w-full rounded-xl" variant="outline" onClick={() => setOpen(false)}>Close</Button>
          </div>
        </DialogContent>
      </Dialog>
    </Context.Provider>
  );
};
