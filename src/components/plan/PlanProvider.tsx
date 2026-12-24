"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Check, Crown, Minus } from "lucide-react";
import { getMyPlan } from "@/actions/user";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { isFreeTemplate, left, money, PRICE, type Counted, type Plan } from "@/lib/plan";
import type { Feature, TryFeature } from "@/lib/access-rules";
import { GROUPS } from "@/lib/pricing";

type PlanContext = Plan & {
  /** False once a free user has created all their presentations. */
  canCreate: boolean;
  left: (what: Counted) => number;
  canUseTemplate: (id: string) => boolean;
  can: (feature: Feature) => boolean;
  /** Open only because the one free try is still left. */
  trying: (feature: Feature) => boolean;
  /** Does it when the feature is open. Otherwise it asks once more, because it may just have been opened, and then explains. */
  use: (feature: Feature, go: () => void, why?: string) => void;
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

/** The three AI tools are listed by their own names here. */
const TOOL: Record<string, string> = { "Review a PowerPoint, PDF or Visora deck": "AI Presentation Critic", "Rehearse out loud": "AI Rehearsal Coach", "Turn a presentation into a video": "AI Video Maker" };
const ROWS = GROUPS.flatMap((g) => g.rows).filter((r) => r.short).map((r) => [TOOL[r.name] ?? r.name, r.free, r.premium === true ? "Included" : r.premium] as const);

const hasTry = (p: Plan, f: Feature) => !p.features[f] && !!p.tries[f as TryFeature];
const isOpen = (p: Plan, f: Feature) => p.features[f] || hasTry(p, f);

export const PlanProvider: React.FC<{ plan: Plan; children: React.ReactNode }> = ({ plan: initial, children }) => {
  const [plan, setPlan] = useState(initial);
  useEffect(() => setPlan(initial), [initial]);
  const [open, setOpen] = useState(false);
  const [why, setWhy] = useState("");
  const path = usePathname();

  const reload = useCallback(() => { getMyPlan().then((p) => { if (p) setPlan(p); }).catch(() => {}); }, []);
  // This provider stays while people move between pages, so the numbers are read again on each page.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    reload();
  }, [path, reload]);
  // Somebody who comes back to this tab sees at once what was opened or closed for them meanwhile.
  useEffect(() => {
    let last = 0;
    const back = () => { if (document.visibilityState === "visible" && Date.now() - last > 4000) { last = Date.now(); reload(); } };
    window.addEventListener("focus", back); document.addEventListener("visibilitychange", back);
    return () => { window.removeEventListener("focus", back); document.removeEventListener("visibilitychange", back); };
  }, [reload]);

  const value = useMemo<PlanContext>(() => ({
    ...plan,
    canCreate: left(plan, "created") > 0,
    left: (what) => left(plan, what),
    can: (feature) => isOpen(plan, feature),
    trying: (feature) => hasTry(plan, feature),
    canUseTemplate: (id) => plan.features.templates || isFreeTemplate(id),
    upgrade: (reason = "") => { setWhy(reason); setOpen(true); },
    use: async (feature, go, reason = "") => {
      if (isOpen(plan, feature)) { go(); return; }
      const now = await getMyPlan().catch(() => null);
      if (now) setPlan(now);
      if (now && isOpen(now, feature)) go(); else { setWhy(reason); setOpen(true); }
    },
    reload,
  }), [plan, reload]);

  return (
    <Context.Provider value={value}>
      {children}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92vh] gap-0 overflow-y-auto rounded-2xl p-0 sm:max-w-lg" onKeyDown={(e) => { if (e.key !== "Escape") e.stopPropagation(); }}>
          <div className="bg-[#0b1024] px-7 pb-6 pt-7 text-white">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300"><Crown className="h-5 w-5" /></span>
            <DialogTitle className="mt-4 text-xl font-semibold tracking-tight">{plan.premium ? "Not available right now" : "Do more with Premium"}</DialogTitle>
            <DialogDescription className="mt-1.5 text-[15px] leading-relaxed text-white/75">{plan.premium ? "This is not included for your account at the moment. Please contact Visora if you need it." : why || "Create without limits, with every template and AI tool."}</DialogDescription>
          </div>
          <div className="px-7 py-5">
            {!plan.premium && <><table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-muted-foreground"><th className="pb-2 font-medium"><span className="sr-only">Feature</span></th><th className="pb-2 pr-3 font-medium">Free</th><th className="pb-2 font-medium text-foreground">Premium</th></tr></thead>
              <tbody>{ROWS.map(([name, free, premium]) => (
                <tr key={name} className="border-t align-top"><td className="py-2.5 pr-3">{name}</td><td className="py-2.5 pr-3 text-muted-foreground">{free || <Minus className="h-4 w-4" aria-label="Not included" />}</td>
                  <td className="py-2.5 font-medium"><span className="flex gap-1.5"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />{premium}</span></td></tr>
              ))}</tbody>
            </table>
            <p className="mt-4 rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground"><span className="font-medium text-foreground">Planned price: {money(PRICE.month)} a month, or {money(PRICE.year)} a year.</span> Premium cannot be bought yet. Everything you have made stays yours to open, edit and download. <a href="/#pricing" target="_blank" className="whitespace-nowrap font-medium text-foreground underline underline-offset-2">Compare the plans</a></p></>}
            <Button className="mt-4 h-10 w-full rounded-xl" variant="outline" onClick={() => setOpen(false)}>Close</Button>
          </div>
        </DialogContent>
      </Dialog>
    </Context.Provider>
  );
};
