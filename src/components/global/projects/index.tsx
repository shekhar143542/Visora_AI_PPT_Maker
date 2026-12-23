'use client'

import React from 'react'
import { Project } from '@prisma/client'
import { motion } from 'framer-motion'
import { containerVariants } from '@/lib/constants'
import ProjectCard from '@/components/global/project-card';

type Props = {
  projects:Project[]
}

const Projects = ({projects}: Props) => {
  return (
    <motion.div className='grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4'
    variants={containerVariants}
    initial="hidden"
    animate="visible"
    >
      {projects.map((project) => (
        <ProjectCard 
        key={project.id} 
        projectId={project?.id}
        title={project?.title}
        createdAt={project?.createdAt.toString()}
        isDeleted={project?.isDeleted ?? false}
        slideData={project?.slides}
        themeName={project.themeName ?? "Default"}
        source={(project as any)?.source}
        originalFileName={(project as any)?.originalFileName}
        importDate={(project as any)?.importDate?.toString()}
        />
      ))}
    </motion.div>
  )
}

export default Projects
