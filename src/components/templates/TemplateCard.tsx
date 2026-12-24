"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Heart, Lock } from "lucide-react";
import type { JsonValue } from "@prisma/client/runtime/library";
import ThumbnailPreview from "@/components/global/project-card/thumbnail-preview";
import { usePlan } from "@/components/plan/PlanProvider";
import { themeByName } from "@/lib/deck/themes";
import { templateDeck, type Template } from "@/lib/templates";
import { useSavedTemplates } from "@/store/useSavedTemplates";
import { cn } from "@/lib/utils";

export const TemplateCard: React.FC<{ template: Template; className?: string }> = ({ template: t, className }) => {
  const [active, setActive] = useState(false);
  const { can, canUseTemplate } = usePlan();
  const premium = can("templates");
  const open = canUseTemplate(t.id);
  const saved = useSavedTemplates((s) => s.ids.includes(t.id));
  const toggle = useSavedTemplates((s) => s.toggle);
  return (
    <article className={cn("group/tpl relative", className)} onPointerEnter={() => setActive(true)} onPointerLeave={() => setActive(false)} onFocus={() => setActive(true)} onBlur={() => setActive(false)}>
      <Link href={`/templates/${t.id}`} className="block rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-4 focus-visible:ring-offset-background">
        <div className="relative overflow-hidden rounded-2xl shadow-sm ring-1 ring-black/10 transition duration-300 group-hover/tpl:-translate-y-1 group-hover/tpl:shadow-2xl group-hover/tpl:shadow-black/20 dark:ring-white/10 dark:group-hover/tpl:shadow-black/60">
          <ThumbnailPreview slides={templateDeck(t) as unknown as JsonValue} theme={themeByName(t.themes[0])} title={t.name} playing={active} />
          {!premium && <span className={cn("absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-white shadow-sm", open ? "bg-emerald-600" : "bg-black/65 backdrop-blur")}>{!open && <Lock className="h-3 w-3" />}{open ? "Free" : "Premium"}</span>}
        </div>
        <div className="px-1 pt-3"><h3 className="truncate text-sm font-semibold">{t.name}</h3><p className="mt-0.5 truncate text-xs text-muted-foreground">{t.category} · {t.slides.length} slides</p></div>
      </Link>
      <button type="button" aria-pressed={saved} aria-label={saved ? `Remove ${t.name} from saved` : `Save ${t.name}`} onClick={() => toggle(t.id)}
        className={cn("absolute right-2.5 top-2.5 rounded-full bg-black/50 p-2 text-white opacity-0 backdrop-blur transition hover:scale-110 focus-visible:opacity-100 group-hover/tpl:opacity-100", saved && "opacity-100")}><Heart className={cn("h-3.5 w-3.5", saved && "fill-rose-500 text-rose-500")} /></button>
    </article>
  );
};
