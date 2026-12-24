"use server";

import { client } from "@/lib/prisma";
import { criticAccount } from "@/lib/critic/access";
import { allThemes } from "@/lib/deck/themes";
import type { JsonValue } from "@prisma/client/runtime/library";

/** The slides of one of the user's own presentations, for the Critic, the Rehearsal Coach and the Video Maker. */
export const deckForCritic = async (id: string): Promise<{ title?: string; themeName?: string | null; slides?: JsonValue; error?: string }> => {
  try {
    const who = await criticAccount({ feature: ["critic", "rehearsal", "video"], locked: "This tool is part of Premium." });
    if (!who.account) return { error: who.refused };
    const p = await client.project.findFirst({ where: { id: String(id), userId: who.account.id, isDeleted: false }, select: { title: true, themeName: true, slides: true } });
    return p ? { title: p.title, themeName: p.themeName, slides: p.slides } : { error: "This presentation was not found." };
  } catch (e) {
    console.error("🔴 Critic could not open a presentation", e);
    return { error: "This presentation could not be opened. Please try again." };
  }
};

/** Saves the result as a new presentation. The one that was reviewed is never changed. */
export const saveReviewed = async (title: string, themeName: string, slides: JsonValue, fromFile: boolean): Promise<{ id?: string; error?: string }> => {
  try {
    const who = await criticAccount();
    if (!who.account) return { error: who.refused };
    if (!Array.isArray(slides) || !slides.length || slides.length > 130) return { error: "There is nothing to save." };
    const names = slides.map((s) => String((s as { slideName?: unknown })?.slideName ?? "").slice(0, 200));
    const project = await client.project.create({
      data: {
        title: String(title).trim().slice(0, 200) || "Improved presentation", userId: who.account.id, outlines: names.filter(Boolean), slides,
        themeName: allThemes.some((t) => t.name === themeName) ? themeName : "Porcelain", source: fromFile ? "imported" : "ai-generated",
      },
      select: { id: true },
    });
    return { id: project.id };
  } catch (e) {
    console.error("🔴 Critic could not save", e);
    return { error: "The presentation could not be saved. Please try again." };
  }
};
