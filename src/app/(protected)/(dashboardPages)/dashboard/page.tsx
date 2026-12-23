import React from "react";
import { getAllProjects } from "@/actions/project";
import { onAuthenticateUser } from "@/actions/user";
import { Home } from "@/components/dashboard/Home";

const Dashboard = async () => {
  const [{ user }, projects] = await Promise.all([onAuthenticateUser(), getAllProjects()]);
  return (
    <Home
      name={user?.name.replace(/\bnull\b/g, "").trim().split(" ")[0] || "there"}
      canCreate={!!user?.subscription}
      projects={(projects.data ?? []).map((p) => ({ id: p.id, title: p.title, createdAt: p.createdAt.toISOString(), updatedAt: p.updatedAt.toISOString(), slides: p.slides, themeName: p.themeName, source: p.source }))}
    />
  );
};

export default Dashboard;
