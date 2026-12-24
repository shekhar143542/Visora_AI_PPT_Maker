import React from "react";
import { redirect } from "next/navigation";
import { onAuthenticateUser } from "@/actions/user";
import { getRecentProjects } from "@/actions/project";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import AppSidebar from "@/components/global/app-sidebar";
import { ConnectionProblem } from "@/components/global/connection-problem";
import { PAUSED_PAGE } from "@/components/global/paused";
import UpperInfoBar from "@/components/global/upper-info-bar";

const layout = async ({ children }: { children: React.ReactNode }) => {
  const { user, status } = await onAuthenticateUser();
  if (!user) {
    if (status === 403) redirect("/sign-in");
    if (status === 423) return <ConnectionProblem {...PAUSED_PAGE} />;
    return <ConnectionProblem />;
  }
  const projects = ((await getRecentProjects()).data ?? []).map(({ id, title }) => ({ id, title }));
  return (
    <SidebarProvider style={{ "--sidebar-width": "15.5rem" } as React.CSSProperties}>
      <AppSidebar user={user} recentProjects={projects} />
      <SidebarInset className="min-w-0">
        <UpperInfoBar projects={projects} />
        <div className="mx-auto w-full max-w-[1480px] px-4 py-6 lg:px-8 lg:py-8">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
};

export default layout;
