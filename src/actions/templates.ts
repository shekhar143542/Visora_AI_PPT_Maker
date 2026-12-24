"use server";

import { client } from "@/lib/prisma";
import { onAuthenticateUser } from "./user";
import { aiErrorMessage, personaliseSpecs } from "@/lib/deck/ai";
import { buildSlide } from "@/lib/deck/layouts";
import { allThemes } from "@/lib/deck/themes";
import { rightsFor, SWITCHED_OFF } from "@/lib/access";
import { isFreeTemplate, LIMIT_MESSAGE } from "@/lib/plan";
import { freshDeck, templateById } from "@/lib/templates";
import { giveBack, take } from "@/lib/usage";

/** Copy a template into the user's own presentations, optionally rewritten by the AI for their topic. */
export const createFromTemplate = async (templateId: string, themeName: string, topic?: string): Promise<{ id?: string; error?: string }> => {
  let undo = async () => {};
  try {
    const { user } = await onAuthenticateUser();
    if (!user) return { error: "Please sign in again." };
    const template = templateById(templateId);
    if (!template) return { error: "This template no longer exists." };
    const theme = allThemes.some((t) => t.name === themeName) ? themeName : template.themes[0];
    const about = topic?.trim().slice(0, 1500);
    const { features, premium } = await rightsFor(user);
    if (!features.templates && !isFreeTemplate(template.id)) return { error: premium ? SWITCHED_OFF : "This template is part of Premium." };
    if (about && !features.personalise) return { error: premium ? SWITCHED_OFF : "Personalising templates with AI is part of Premium." };
    if (!(await take(user, "created"))) return { error: LIMIT_MESSAGE.created };
    undo = () => giveBack(user, "created");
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
    await undo();
    console.error("🔴 Template failed", e);
    return { error: aiErrorMessage(e) };
  }
};
