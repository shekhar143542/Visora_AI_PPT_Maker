"use client";

import { useRouter } from "next/navigation";
import React, { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { getProjectById, renameProject, saveDeck, updateTheme } from "@/actions/project";
import { themeByName } from "@/lib/deck/themes";
import { toDeck } from "@/lib/deck/legacy";
import { buildSlide } from "@/lib/deck/layouts";
import type { DeckSlide } from "@/lib/deck/types";
import type { Theme } from "@/lib/types";
import { LiveGeneration } from "@/components/live-deck/LiveGeneration";
import { useDeckStore } from "@/store/useDeckStore";
import { useSlideStore } from "@/store/useSlideStore";
import { Studio } from "./studio/Studio";

/** An outline that still has to become slides. */
export type Draft = { title: string; outlines: string[]; themeName: string | null };

/** The editor. With a draft it first makes the slides live, then becomes the editor in the same place. */
export const Workspace: React.FC<{ id: string; draft?: Draft }> = ({ id, draft: given }) => {
  const router = useRouter();
  // Decided once, on opening. A background refresh during generation already finds saved slides
  // and must not end what the user is watching.
  const [draft] = useState(given);
  const [title, setTitle] = useState<string | null>(null);
  /** Set while the AI is making the slides in front of the user. */
  const [live, setLive] = useState<Draft | null>(draft ?? null);
  const [theme, setTheme] = useState<Theme>(() => themeByName(draft?.themeName));

  useEffect(() => {
    if (draft) return; // The slides do not exist yet: there is nothing to open.
    let live = true;
    setTitle(null);
    // The slides already exist, so the address should be the editor's.
    if (window.location.pathname.endsWith("/generate")) window.history.replaceState(null, "", `/presentation/${id}`);
    (async () => {
      const res = await getProjectById(id).catch(() => null);
      if (!live) return;
      const project = res?.data;
      if (!project) {
        toast.error("This presentation could not be opened");
        router.replace("/dashboard");
        return;
      }
      const deck = toDeck(project.slides);
      if (!deck.length && project.source !== "imported" && project.outlines.length) {
        // Slides were never generated. Continue where the user left off.
        useSlideStore.getState().setProject({ ...project, slides: null });
        router.replace(`/presentation/${id}/select-theme`);
        return;
      }
      useDeckStore.getState().load(deck.length ? deck : [buildSlide({ layout: "title", title: project.title })]);
      setTheme(themeByName(project.themeName));
      setTitle(project.title);
    })();
    return () => { live = false; };
  }, [id, router, draft]);

  const onSave = useCallback(async (slides: DeckSlide[]) => {
    const res = await saveDeck(id, JSON.parse(JSON.stringify(slides)));
    if (res.status !== 200) throw new Error(res.error);
  }, [id]);

  const onTheme = useCallback(async (next: Theme) => {
    setTheme(next);
    const res = await updateTheme(id, next.name).catch(() => null);
    if (res?.status !== 200) toast.error("The theme could not be saved");
  }, [id]);

  const onRename = useCallback(async (next: string) => {
    const before = title;
    setTitle(next);
    const res = await renameProject(id, next).catch(() => null);
    if (res?.status !== 200) {
      setTitle(before);
      toast.error("The title could not be saved");
    }
  }, [id, title]);

  const onLiveFinish = useCallback(async (slides: DeckSlide[], saved: boolean) => {
    if (!live) return;
    // From here on this is the editor, so a reload opens it.
    window.history.replaceState(null, "", `/presentation/${id}`);
    useDeckStore.getState().load(slides);
    setTitle(live.title);
    setLive(null);
    if (!saved) await onSave(slides).catch(() => toast.error("The slides could not be saved. Change something to try again."));
  }, [id, live, onSave]);

  if (live) {
    return <LiveGeneration projectId={id} title={live.title} outlines={live.outlines} theme={theme} onFinish={onLiveFinish} onBack={() => router.push(`/presentation/${id}/select-theme`)} />;
  }

  if (title === null) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 size={40} className="animate-spin text-muted-foreground" aria-label="Opening presentation" />
      </div>
    );
  }
  return <Studio key={id} title={title} theme={theme} onTheme={onTheme} onRename={onRename} onSave={onSave} />;
};
