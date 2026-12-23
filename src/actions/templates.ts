"use server";

import { client } from "@/lib/prisma";
import { onAuthenticateUser } from "./user";
import { aiErrorMessage, personaliseSpecs } from "@/lib/deck/ai";
import { buildSlide } from "@/lib/deck/layouts";
import { allThemes } from "@/lib/deck/themes";
import { freshDeck, templateById } from "@/lib/templates";

/** Copy a template into the user's own presentations, optionally rewritten by the AI for their topic. */
export const createFromTemplate = async (templateId: string, themeName: string, topic?: string): Promise<{ id?: string; error?: string }> => {
  try {
    const { user } = await onAuthenticateUser();
    if (!user) return { error: "Please sign in again." };
    if (!user.subscription) return { error: "Templates need an active subscription." };
    const template = templateById(templateId);
    if (!template) return { error: "This template no longer exists." };
    const theme = allThemes.some((t) => t.name === themeName) ? themeName : template.themes[0];
    const about = topic?.trim().slice(0, 1500);
    const specs = about ? await personaliseSpecs(template.slides, template.name, about) : null;
    const slides = JSON.parse(JSON.stringify(specs ? specs.map(buildSlide) : freshDeck(template)));
    const project = await client.project.create({
      data: {
        title: (specs?.[0].title ?? template.name).slice(0, 200), userId: user.id, slides, themeName: theme, source: "template",
        outlines: (specs ?? template.slides).map((s) => s.title ?? "").filter(Boolean),
      },
    });
    return { id: project.id };
  } catch (e) {
    console.error("🔴 Template failed", e);
    return { error: aiErrorMessage(e) };
  }
};
