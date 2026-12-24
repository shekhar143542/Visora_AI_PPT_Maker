import type { Metadata } from "next";
import { getRecentProjects } from "@/actions/project";
import { mySharedReports } from "@/actions/share";
import { Critic } from "@/components/critic/Critic";

export const metadata: Metadata = { title: "AI Critic | Visora" };
export default async function Page() {
  const [recent, shared] = await Promise.all([getRecentProjects(), mySharedReports()]);
  const mine = (recent.data ?? []).map(({ id, title, updatedAt }) => ({ id, title, updatedAt: updatedAt.toISOString() }));
  return <Critic mine={mine} shared={shared} />;
}
