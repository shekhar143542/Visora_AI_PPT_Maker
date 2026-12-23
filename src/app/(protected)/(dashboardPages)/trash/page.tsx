import React from "react";
import { Trash2 } from "lucide-react";
import { getDeletedProjects } from "@/actions/project";
import ProjectCard from "@/components/global/project-card";

const Trash = async () => {
  const { data } = await getDeletedProjects();
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Trash</h1>
      <p className="mt-1 text-sm text-muted-foreground">Restore a presentation, or delete it forever.</p>
      {data.length ? (
        <div className="mt-7 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {data.map((p) => <ProjectCard key={p.id} trashed project={{ id: p.id, title: p.title, createdAt: p.createdAt.toISOString(), updatedAt: p.updatedAt.toISOString(), slides: p.slides, themeName: p.themeName, source: p.source }} />)}
        </div>
      ) : (
        <div className="mt-7 rounded-3xl border border-dashed py-20 text-center"><Trash2 className="mx-auto h-8 w-8 text-muted-foreground" strokeWidth={1.5} /><p className="mt-3 font-medium">The trash is empty</p></div>
      )}
    </div>
  );
};

export default Trash;
