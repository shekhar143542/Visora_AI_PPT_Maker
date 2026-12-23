import { redirect } from "next/navigation";
import { getProjectById } from "@/actions/project";
import { Workspace } from "../_components/Workspace";

export const dynamic = "force-dynamic";

/** Makes the slides of a new presentation live, in front of the user. */
export default async function Page({ params }: { params: Promise<{ presentationId: string }> }) {
  const { presentationId: id } = await params;
  const { data: project } = await getProjectById(id);
  if (!project) redirect("/dashboard");
  const outlines = project.outlines.slice(0, 30);
  // No draft when slides exist (made earlier, or the page was reloaded): that opens the editor.
  const made = Array.isArray(project.slides) && project.slides.length > 0;
  return <Workspace key={id} id={id} draft={made || !outlines.length ? undefined : { title: project.title, outlines, themeName: project.themeName }} />;
}
