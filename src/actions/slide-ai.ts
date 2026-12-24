"use server";

import { currentUser } from "@clerk/nextjs/server";
import { client } from "@/lib/prisma";
import { aiErrorMessage, editSlideSpec, illustrate, rewriteTexts, writeOneSlide } from "@/lib/deck/ai";
import type { SlideSpec } from "@/lib/deck/spec";
import { remember } from "@/lib/access";
import { LIMIT_MESSAGE } from "@/lib/plan";
import { giveBack, take } from "@/lib/usage";

type Result<T> = { data?: T; error?: string };

/** AI calls cost money, so every one checks the account first. */
const run = async <T>(job: () => Promise<T>): Promise<Result<T>> => {
  let undo = async () => {};
  try {
    const user = await currentUser();
    const account = user && (await client.user.findUnique({ where: { clerkId: user.id } }));
    if (!account) return { error: "Please sign in again." };
    if (!(await take(account, "aiEdits"))) return { error: LIMIT_MESSAGE.aiEdits };
    undo = () => giveBack(account, "aiEdits");
    const data = JSON.parse(JSON.stringify(await job())) as T;
    await remember(account.id, "edit");
    return { data };
  } catch (e) {
    await undo();
    console.error("🔴 AI edit failed", e);
    return { error: aiErrorMessage(e) };
  }
};

const need = (s: string, max: number) => {
  if (typeof s !== "string" || !s.trim()) throw new Error("Nothing to work with.");
  return s.trim().slice(0, max);
};

export const aiEditSlide = async (spec: SlideSpec, instruction: string, deckTitle: string) =>
  run(() => editSlideSpec(spec, need(instruction, 600), String(deckTitle).slice(0, 200)));

export const aiNewSlide = async (request: string, deckTitle: string, titles: string[]) =>
  run(async () => (await illustrate([await writeOneSlide(need(request, 4000), String(deckTitle).slice(0, 200), titles.slice(0, 60).map(String))]))[0]);

export const aiRewriteTexts = async (texts: string[], instruction: string) =>
  run(() => rewriteTexts(texts.slice(0, 80).map((t) => need(t, 3000)), need(instruction, 600)));
