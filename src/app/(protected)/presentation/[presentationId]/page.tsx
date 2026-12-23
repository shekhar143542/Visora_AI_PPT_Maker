"use client";

import { useParams, useRouter } from "next/navigation";
import React, { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { getProjectById, renameProject, saveDeck, updateTheme } from "@/actions/project";
import { themeByName } from "@/lib/deck/themes";
import { toDeck } from "@/lib/deck/legacy";
import { buildSlide } from "@/lib/deck/layouts";
import type { DeckSlide } from "@/lib/deck/types";
import type { Theme } from "@/lib/types";
import { useDeckStore } from "@/store/useDeckStore";
import { useSlideStore } from "@/store/useSlideStore";
import { Studio } from "./_components/studio/Studio";

const Page = () => {
  const { presentationId: id } = useParams<{ presentationId: string }>();
  const router = useRouter();
  const [title, setTitle] = useState<string | null>(null);
  const [theme, setTheme] = useState<Theme>(() => themeByName());

  useEffect(() => {
    let live = true;
    setTitle(null);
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
  }, [id, router]);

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

  if (title === null) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 size={40} className="animate-spin text-muted-foreground" aria-label="Opening presentation" />
      </div>
    );
  }
  return <Studio key={id} title={title} theme={theme} onTheme={onTheme} onRename={onRename} onSave={onSave} />;
};

export default Page;
