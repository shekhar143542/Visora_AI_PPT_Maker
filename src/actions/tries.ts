"use server";

import { criticAccount } from "@/lib/critic/access";
import { takeTry } from "@/lib/tries";
import { VIDEO_LOCKED } from "@/lib/video/types";

/** Asked before a video is made. For free users this is the moment their one try is used. */
export const beginVideo = async (run: string): Promise<{ error?: string }> => {
  const id = String(run), who = await criticAccount({ locked: VIDEO_LOCKED, feature: ["video"], tryOf: "video", run: id });
  if (!who.account) return { error: who.refused };
  if (who.trial && !(await takeTry(who.account.id, "video", id).catch(() => false))) return { error: VIDEO_LOCKED };
  return {};
};
