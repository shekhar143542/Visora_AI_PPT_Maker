import type { Metadata } from "next";
import { getRecentProjects } from "@/actions/project";
import { Rehearsal } from "@/components/rehearsal/Rehearsal";

export const metadata: Metadata = { title: "Rehearsal Coach | Visora" };
export default async function Page() {
  const mine = ((await getRecentProjects()).data ?? []).map(({ id, title, updatedAt }) => ({ id, title, updatedAt: updatedAt.toISOString() }));
  return <Rehearsal mine={mine} />;
}
