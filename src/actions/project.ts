'use server'

import { client } from "@/lib/prisma";
import { onAuthenticateUser } from "./user"
import { OutlineCard } from "@/lib/types";
import { rightsFor } from "@/lib/access";
import { LIMIT_MESSAGE } from "@/lib/plan";
import { giveBack, take } from "@/lib/usage";

export const getAllProjects = async () => {

    try {
        
        const checkUser = await onAuthenticateUser();

        if(checkUser.status !== 200 || !checkUser.user){
            return {
                status: 403,
                message: 'User not authenticated'
            }
        }

        const projects = await client.project.findMany({

            where:{
                userId: checkUser.user.id,
                isDeleted: false,
            },
            orderBy: {
                updatedAt: 'desc'
            },

        })
        
        if (projects.length === 0) {
            return {
                status: 404,
                message: 'No projects found'
            }
        }

        return {
            status: 200,
            data: projects
        }

    } catch (error) {
        console.log(error)
        return {
            status: 500,
            message: 'Internal server error'
        }
    }

}

export const getRecentProjects = async () => {
    try {

        const checkUser = await onAuthenticateUser();
        if(checkUser.status !== 200 || !checkUser.user){
            return {
                status: 403,
                message: 'User not authenticated'
             }
        }

        const projects = await client.project.findMany({
            where: {
                userId: checkUser.user.id,
                isDeleted: false,
            },
            orderBy: {
                updatedAt: 'desc'
            },
            // The sidebar and search only need names, not whole slide decks.
            select: { id: true, title: true, updatedAt: true },
            take: 200,
        });
        
        if (projects.length === 0) {
            return {
                status: 404,
                message: 'No recent projects found'
            }
        }

        return{
            status: 200,
            data: projects
        }

    } catch (error) {
        console.log(error)
        return {
            status: 500,
            message: 'Internal server error'
        }
        
    }
}

export const recoverProject = async (projectId: string) => {
     try {

        const checkUser = await onAuthenticateUser();

        if(checkUser.status !== 200 || !checkUser.user){
            return {
                status: 403,
                message: 'User not authenticated'
             }
        }

        const updatedProject = await client.project.update({
            where: {
                id:projectId,
                userId: checkUser.user.id,
            },

            data: {
                isDeleted:false,
            },
        })

        if(!updatedProject){

            return {
                status: 500,
                error: "Failed to recover project"
            }
        }

        return {

            status:200,
            data:updatedProject
        }
        
     } catch (error) {
        console.log(error)
        return {
            status: 500,
            message: 'Internal server error',
     }
}
}

export const deleteProject = async (projectId: string) => {

    try {
        const checkUser = await onAuthenticateUser();

        if(checkUser.status !== 200 || !checkUser.user){
            return {
                status: 403,
                message: 'User not authenticated'
             }
        }

        const updatedProject = await client.project.update({
            where: {
                id:projectId,
                userId: checkUser.user.id,
            },

            data: {
                isDeleted:true,
            },
        })

         if(!updatedProject){

            return {
                status: 500,
                error: "Failed to delete project"
            }
        }

         return {

            status:200,
            data:updatedProject
        }

    } catch (error) {
        console.log(error)
        return {
            status: 500,
            message: 'Internal server error',
     }
    }
}

export const createProject = async (
    title: string, 
    outlines: OutlineCard[], 
    options?: {
        source?: 'ai-generated' | 'imported'
        originalFileName?: string
        fileSize?: number
        fileType?: string
    }
) => {
    try {
        if(!title || !outlines || outlines.length === 0) {
            return {
                status: 400,
                message: 'Title and outlines are required'
            }
        }
        
        const allOutlines = outlines.map((outline) => outline.title)
        const checkUser = await onAuthenticateUser();
        if(checkUser.status !== 200 || !checkUser.user){
            return {
                status: 403,
                message: 'User not authenticated'
            }
        }
        
        const { user } = checkUser;
        const most = (await rightsFor(user)).limits.slides ?? Infinity
        if (options?.source !== 'imported' && outlines.length > most) {
            return { status: 403, message: `Your plan makes up to ${most} slides at a time. Please remove some.` }
        }
        if (!(await take(user, 'created'))) return { status: 403, message: LIMIT_MESSAGE.created }

        const project = await client.project.create({
            data: {
                title,
                userId: checkUser.user.id,
                outlines: allOutlines,
                createdAt: new Date(),
                updatedAt: new Date(),
                source: options?.source || 'ai-generated',
                originalFileName: options?.originalFileName,
                importDate: options?.source === 'imported' ? new Date() : null,
                fileSize: options?.fileSize,
                fileType: options?.fileType,
            },
        }).catch(async (error) => {
            await giveBack(user, 'created');
            throw error;
        });

        if(!project) {
            return {
                status: 500,
                message: 'Failed to create project'
            }
        }
        return {
            status: 200,
            data: project
        }

    } catch (error) {
        console.log(error);
        return {
            status: 500,
            message: 'Internal server error'
        }
        
    }
}


export const getProjectById = async (projectId: string) => {
    try {
        const checkUser = await onAuthenticateUser();
        if(checkUser.status !== 200 || !checkUser.user){
            return {status: 403, error: 'User not authenticated'}
        }


        const project = await client.project.findFirst({
            where:{id:projectId},
        })

        if(!project){
            return{
                status:404,
                error: 'Project not found'
            }
        }

        return{
            status:200,
            data:project
        }

    } catch (error) {
        return {
            status:500,
            error:'Internal server error'
        }
    }
}


import { JsonValue } from "@prisma/client/runtime/library";

export const updateSlides = async (projectId: string, slides: JsonValue) => {
  try {
    // console.log("Updating slides for project with ID:", projectId);
    // console.log("Slides:", slides);

    // Validate input
    if (!projectId || !slides ) {
      return { status: 400, error: "Project ID and slides are required." };
    }

    const checkUser = await onAuthenticateUser();
    if (checkUser.status !== 200 || !checkUser.user) {
      return { status: 403, error: "User not authenticated" };
    }

    // Update the project with the new slides
    const updatedProject = await client.project.update({
      where: {
        id: projectId,
        userId: checkUser.user.id,
      },
      data: {
        slides,
      },
    });

    if (!updatedProject) {
      return { status: 500, error: "Failed to update slides" };
    }

    return { status: 200, data: updatedProject };
  } catch (error) {
    console.error("🔴 ERROR", error);
    return { status: 500, error: "Internal server error" };
  }
}


export const updateTheme = async(projectId:string, theme: string) => {
  try{// Validate input
    if (!projectId || !theme ) {
      return { status: 400, error: "Project ID and slides are required." };
    }

    const checkUser = await onAuthenticateUser();
    if (checkUser.status !== 200 || !checkUser.user) {
      return { status: 403, error: "User not authenticated" };
    }

    // Update the project with the new slides
    const updatedProject = await client.project.update({
      where: {
        id: projectId,
        userId: checkUser.user.id,
      },
      data: {
        themeName:theme,
      },
    });

    if (!updatedProject) {
      return { status: 500, error: "Failed to update slides" };
    }

    return { status: 200, data: updatedProject };

  }catch(error){
    console.error("🔴 ERROR", error);
    return { status: 500, error: "Internal server error" };
  }
}

/** Autosave from the editor. Returns only a status, so large decks are not sent back every time. */
export const saveDeck = async (projectId: string, slides: JsonValue) => {
  try {
    const checkUser = await onAuthenticateUser();
    if (checkUser.status !== 200 || !checkUser.user) return { status: 403, error: "Please sign in again." };
    if (!projectId || !Array.isArray(slides)) return { status: 400, error: "Nothing to save." };
    const { count } = await client.project.updateMany({
      where: { id: projectId, userId: checkUser.user.id },
      data: { slides },
    });
    return count ? { status: 200 } : { status: 404, error: "Presentation not found." };
  } catch (error) {
    console.error("🔴 ERROR", error);
    return { status: 500, error: "Internal server error" };
  }
};

export const renameProject = async (projectId: string, title: string) => {
  try {
    const checkUser = await onAuthenticateUser();
    if (checkUser.status !== 200 || !checkUser.user) return { status: 403, error: "Please sign in again." };
    const name = title.trim().slice(0, 200);
    if (!name) return { status: 400, error: "The title cannot be empty." };
    const { count } = await client.project.updateMany({
      where: { id: projectId, userId: checkUser.user.id },
      data: { title: name },
    });
    return count ? { status: 200 } : { status: 404, error: "Presentation not found." };
  } catch (error) {
    console.error("🔴 ERROR", error);
    return { status: 500, error: "Internal server error" };
  }
};

export const getDeletedProjects = async () => {
  try {
    const checkUser = await onAuthenticateUser();
    if (!checkUser.user) return { status: 403, data: [] };
    const data = await client.project.findMany({ where: { userId: checkUser.user.id, isDeleted: true }, orderBy: { updatedAt: "desc" } });
    return { status: 200, data };
  } catch (error) {
    console.error("🔴 ERROR", error);
    return { status: 500, data: [] };
  }
};

/** Only works on presentations that are already in the trash. */
export const deleteForever = async (projectId: string) => {
  try {
    const checkUser = await onAuthenticateUser();
    if (!checkUser.user) return { status: 403, error: "Please sign in again." };
    const { count } = await client.project.deleteMany({ where: { id: projectId, userId: checkUser.user.id, isDeleted: true } });
    return count ? { status: 200 } : { status: 404, error: "Presentation not found." };
  } catch (error) {
    console.error("🔴 ERROR", error);
    return { status: 500, error: "Internal server error" };
  }
};

export const duplicateProject = async (projectId: string) => {
  try {
    const checkUser = await onAuthenticateUser();
    if (!checkUser.user) return { status: 403, error: "Please sign in again." };
    const from = await client.project.findFirst({ where: { id: projectId, userId: checkUser.user.id } });
    if (!from) return { status: 404, error: "Presentation not found." };
    const { user } = checkUser;
    if (!(await take(user, "created"))) return { status: 403, error: LIMIT_MESSAGE.created };
    const copy = await client.project.create({
      data: {
        title: `${from.title} (copy)`.slice(0, 200), userId: checkUser.user.id, outlines: from.outlines, themeName: from.themeName, source: from.source,
        ...(from.slides !== null && { slides: from.slides }),
      },
    }).catch(async (error) => {
      await giveBack(user, "created");
      throw error;
    });
    return { status: 200, id: copy.id };
  } catch (error) {
    console.error("🔴 ERROR", error);
    return { status: 500, error: "Internal server error" };
  }
};
