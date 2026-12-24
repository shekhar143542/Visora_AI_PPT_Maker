import type { Metadata } from "next";
import { getRecentProjects } from "@/actions/project";
import { VideoMaker } from "@/components/video/VideoMaker";

export const metadata: Metadata = { title: "Video Maker | Visora" };
export default async function Page() {
  const mine = ((await getRecentProjects()).data ?? []).map(({ id, title, updatedAt }) => ({ id, title, updatedAt: updatedAt.toISOString() }));
  return <VideoMaker mine={mine} />;
}
