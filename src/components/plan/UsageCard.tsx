"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import { FREE, type Counted } from "@/lib/plan";
import { usePlan } from "./PlanProvider";

const SHOWN: [Counted, string][] = [["created", "Presentations created"], ["outlines", "AI outlines"], ["aiEdits", "AI edits"]];

/** What a free user has used. Premium users have no limits, so they see nothing. */
export const UsageCard: React.FC = () => {
  const plan = usePlan();
  if (plan.premium) return null;
  return (
    <section aria-label="Your free plan" className="flex flex-col gap-5 rounded-2xl border bg-card p-5 shadow-sm lg:flex-row lg:items-center lg:gap-8">
      <div className="lg:w-60"><h2 className="text-sm font-semibold">Free plan</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">{plan.canCreate ? "Deleted presentations still count." : "You can still open, edit and download what you made."}</p></div>
      <div className="grid flex-1 gap-4 sm:grid-cols-3">
        {SHOWN.map(([what, label]) => {
          const used = Math.min(plan.used[what], FREE[what]);
          return (
            <div key={what}>
              <p className="flex justify-between text-xs"><span className="text-muted-foreground">{label}</span><span className="font-medium tabular-nums">{used} of {FREE[what]}</span></p>
              <div role="progressbar" aria-label={label} aria-valuenow={used} aria-valuemin={0} aria-valuemax={FREE[what]} className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"><div className={used >= FREE[what] ? "h-full rounded-full bg-amber-500" : "h-full rounded-full bg-blue-600"} style={{ width: `${(used / FREE[what]) * 100}%` }} /></div>
            </div>
          );
        })}
      </div>
      <Button className="rounded-xl" variant="outline" onClick={() => plan.upgrade()}>See Premium</Button>
    </section>
  );
};
