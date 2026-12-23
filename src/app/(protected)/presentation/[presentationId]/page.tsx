import { redirect } from "next/navigation";
import { Workspace } from "./_components/Workspace";

type Props = { params: Promise<{ presentationId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ params, searchParams }: Props) {
  const { presentationId: id } = await params;
  // Earlier versions started a generation with this address. Decided here on the server, so it
  // also works for a browser tab that still runs older code.
  if ("generate" in (await searchParams)) redirect(`/presentation/${id}/generate`);
  return <Workspace key={id} id={id} />;
}
