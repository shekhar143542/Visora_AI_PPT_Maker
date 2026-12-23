"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import type { User } from "@/generated/prisma";
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader } from "@/components/ui/sidebar";
import { data } from "@/lib/constants";
import type { ProjectName } from "@/components/dashboard/CommandSearch";
import NavMain from "./nav-main";
import RecentOpen from "./recent-open";
import NavFooter from "./nav-footer";

const AppSidebar = ({ recentProjects, user, ...props }: { recentProjects: ProjectName[]; user: User } & React.ComponentProps<typeof Sidebar>) => (
  <Sidebar collapsible="icon" className="border-r" {...props}>
    <SidebarHeader className="h-16 justify-center px-3 group-data-[collapsible=icon]:px-2">
      <Link href="/dashboard" className="flex items-center gap-2.5 rounded-lg" aria-label="Visora home">
        <span className="relative h-8 w-8 shrink-0 overflow-hidden rounded-xl bg-gradient-to-br from-blue-500 to-violet-600 shadow-md shadow-blue-600/25"><Image src="/visora.png" alt="" fill sizes="32px" className="object-cover" /></span>
        <span className="text-lg font-semibold tracking-tight group-data-[collapsible=icon]:hidden">Visora</span>
      </Link>
    </SidebarHeader>
    <SidebarContent className="gap-5 px-2 pt-3">
      <NavMain items={data.navMain} />
      <RecentOpen recentProjects={recentProjects.slice(0, 5)} />
    </SidebarContent>
    <SidebarFooter className="border-t p-2"><NavFooter prismaUser={user} /></SidebarFooter>
  </Sidebar>
);

export default AppSidebar;
