"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useTheme } from "next-themes";
import { Moon, Plus, Sun, Upload } from "lucide-react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import ImportModal from "@/components/import/ImportModal";
import { CommandSearch, type ProjectName } from "@/components/dashboard/CommandSearch";

const UpperInfoBar = ({ projects, canCreate }: { projects: ProjectName[]; canCreate: boolean }) => {
  const { resolvedTheme, setTheme } = useTheme();
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const dark = resolvedTheme !== "light";
  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center gap-3 border-b bg-background/95 px-4 backdrop-blur-xl lg:px-8">
      <SidebarTrigger className="-ml-1" />
      <CommandSearch projects={projects} />
      <div className="ml-auto flex shrink-0 items-center gap-2">
        <Button variant="ghost" size="icon" className="rounded-xl" aria-label={ready && dark ? "Switch to light mode" : "Switch to dark mode"} onClick={() => setTheme(dark ? "light" : "dark")}>
          {ready && (dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />)}
        </Button>
        <ImportModal><Button variant="outline" className="hidden gap-2 rounded-xl md:inline-flex"><Upload className="h-4 w-4" />Import</Button></ImportModal>
        {canCreate
          ? <Button asChild className="gap-2 rounded-xl bg-blue-600 text-white hover:bg-blue-700"><Link href="/create-page"><Plus className="h-4 w-4" /><span className="hidden sm:inline">New presentation</span></Link></Button>
          : <Button disabled className="gap-2 rounded-xl"><Plus className="h-4 w-4" /><span className="hidden sm:inline">New presentation</span></Button>}
      </div>
    </header>
  );
};

export default UpperInfoBar;
