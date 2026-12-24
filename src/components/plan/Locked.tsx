"use client";

import React from "react";
import { ArrowRight, Crown, FileUp, Gift, Lock, LockOpen } from "lucide-react";
import type { Feature } from "@/lib/access-rules";
import { usePlan } from "./PlanProvider";

/** Above the name of a Premium tool: is it locked, part of the plan, opened for this person, or free to try once? */
export const FeatureBadge: React.FC<{ feature: Feature }> = ({ feature }) => {
  const plan = usePlan(), open = plan.can(feature);
  const [Icon, text, look] = plan.trying(feature) ? [Gift, "1 free try", "bg-blue-400/20 text-blue-100"] as const : open ? (plan.premium ? [Crown, "Premium", "bg-amber-400/15 text-amber-200"] as const : [LockOpen, "Open for you", "bg-emerald-400/15 text-emerald-200"] as const) : [Lock, plan.premium ? "Not available right now" : "Locked. Part of Premium", "bg-white/10 text-white/80"] as const;
  return <p className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${look}`}><Icon className="h-3.5 w-3.5" />{text}</p>;
};

/** What stands inside the box for a file: how to begin, or that it is locked. */
export const DropWords: React.FC<{ feature: Feature; over: boolean; title: string; text: string }> = ({ feature, over, title, text }) => {
  const plan = usePlan(), open = plan.can(feature), Icon = open ? FileUp : Lock;
  return (
    <><span className={`flex h-14 w-14 items-center justify-center rounded-2xl ${open ? "bg-white text-[#0b1024]" : "bg-amber-400/20 text-amber-200"}`}><Icon className="h-6 w-6" /></span>
      <span className="mt-5 text-lg font-semibold">{open ? (over ? "Drop it here" : title) : plan.premium ? "Not available for your account" : "Unlock with Premium"}</span>
      <span className="mt-1 text-sm text-white/65">{open ? text : plan.premium ? "Please contact Visora if you need it" : "See what Premium includes"}</span></>
  );
};

/** At the end of a row with one of the user's presentations. */
export const RowAction: React.FC<{ feature: Feature; children: React.ReactNode }> = ({ feature, children }) => usePlan().can(feature)
  ? <span className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-blue-600 dark:text-blue-400">{children}<ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" /></span>
  : <span className="inline-flex shrink-0 items-center gap-1.5 text-sm text-muted-foreground"><Lock className="h-3.5 w-3.5" />Locked</span>;

/** Said before the free try is used, so nobody is surprised afterwards. */
export const TryNote: React.FC<{ feature: Feature; children: React.ReactNode }> = ({ feature, children }) => usePlan().trying(feature)
  ? <p className="flex items-start gap-2.5 rounded-xl border border-blue-500/30 bg-blue-500/10 px-3.5 py-3 text-sm"><Gift className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" /><span>{children}</span></p> : null;
