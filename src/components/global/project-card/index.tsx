'use client';

import { itemVariants } from '@/lib/constants';
import { themeByName } from '@/lib/deck/themes';
import { JsonValue } from '@prisma/client/runtime/library';
import { motion } from 'framer-motion';
import { useRouter } from 'next/navigation';
import React, { useState } from 'react'
import ThumbnailPreview from './thumbnail-preview';
import { timeAgo } from '@/lib/utils';
import AlertDialougBox from '../aler-dialog';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { deleteProject, recoverProject } from '@/actions/project';
import { RotateCcw, Sparkles, Trash2, Upload } from 'lucide-react';

type Props = {
    projectId: string;
    title: string;
    createdAt: string;
    isDeleted: boolean;
    slideData: JsonValue
    themeName: string;
    source?: string;
    originalFileName?: string;
    importDate?: string;
}

const ProjectCard = ({
    projectId,
    title,
    createdAt,
    isDeleted,
    slideData,
    themeName,
    source = 'ai-generated',
    originalFileName,
    importDate,
}:Props) => {

    const [loading,setLoading] = useState(false);

    const [open, setOpen] = useState(false);

    const [active, setActive] = useState(false);

    const router = useRouter();

    const handleNavigateToProject = () => {
        router.push(`/presentation/${projectId}`);
    }

    const theme = themeByName(themeName);

    const handleRecover = async () => {
        setLoading(true)
        if(!projectId){
            setLoading(false)
            toast.error("Error", {
            description:"Project not found"})
                 
            return;
        }

        try {
            const res = await recoverProject(projectId)

            if(res.status!==200 ){
                toast.error("Oopse!", {
                description: res.error || "Something went wrong. Please contact support.",
            })

            return 

            }

            setOpen(false)
            router.refresh()
            toast.success("Success", {
                description:"Project recovered successfully"
            })
        } catch (error) {

            console.log(error)
            toast.error("Oopse!", {
                description:"Something went wrong. Please contact support.",
            })
        } finally {
            setLoading(false)
        }
    }

    const handleDelete = async () => {
        setLoading(true)
        if(!projectId){
            setLoading(false)
            toast.error("Error", {
            description:"Project not found"})
                 
            return;
        }

        try {
            const res = await deleteProject(projectId)

            if(res.status!==200 ){
                toast.error("Oopse!", {
                description: res.error || "Failed to delete the project",
            })

            return 
            
            }

            setOpen(false)
            router.refresh()
            toast.success("Success", {
                description:"Project deleted successfully"
            })
        } catch (error) {

            console.log(error)
            toast.error("Oopse!", {
                description:"Something went wrong. Please contact support.",
            })
        } finally {
            setLoading(false)
        }
    }

  const slideCount = Array.isArray(slideData) ? slideData.length : 0;
  const when = source === 'imported' && importDate ? importDate : createdAt;

  return (
    <motion.article
      variants={itemVariants}
      whileHover={{ y: -6 }}
      transition={{ type: 'spring', stiffness: 320, damping: 26 }}
      onHoverStart={() => setActive(true)}
      onHoverEnd={() => setActive(false)}
      className='group relative flex w-full flex-col overflow-hidden rounded-2xl border bg-card shadow-sm transition-shadow duration-300 hover:shadow-xl hover:shadow-black/10 dark:hover:shadow-black/50'
    >
      <button
        type='button'
        onClick={handleNavigateToProject}
        onFocus={() => setActive(true)}
        onBlur={() => setActive(false)}
        aria-label={`Open ${title}`}
        className='relative block w-full overflow-hidden border-b text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500'
      >
        <ThumbnailPreview slides={slideData} theme={theme} title={title} playing={active} />
        {slideCount > 0 && (
          <span className='absolute right-2.5 top-2.5 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-sm'>
            {slideCount} {slideCount === 1 ? 'slide' : 'slides'}
          </span>
        )}
      </button>

      <div className='flex items-start justify-between gap-2 p-4'>
        <div className='min-w-0'>
          <h3 className='truncate text-[15px] font-semibold text-foreground' title={title}>{title}</h3>
          <p className='mt-1 flex items-center gap-1.5 truncate text-xs text-muted-foreground' suppressHydrationWarning>
            {source === 'imported' ? <Upload className='h-3 w-3 shrink-0' /> : <Sparkles className='h-3 w-3 shrink-0' />}
            {source === 'imported' ? 'Imported' : 'AI generated'} · {timeAgo(when)}
          </p>
          {source === 'imported' && originalFileName && (
            <p className='mt-0.5 truncate text-xs text-muted-foreground'>from {originalFileName}</p>
          )}
        </div>

        <AlertDialougBox
          description={isDeleted
            ? 'This will recover your project and restore your data'
            : 'This will delete your project and send to trash.'}
          className={isDeleted
            ? 'bg-green-500 text-white dark:bg-green-600 hover:bg-green-600 dark:hover:bg-green-700'
            : 'bg-red-500 text-white dark:bg-red-600 hover:bg-red-600 dark:hover:bg-red-700'}
          loading={loading}
          open={open}
          onClick={isDeleted ? handleRecover : handleDelete}
          handleOpen={() => setOpen(!open)}
        >
          <Button
            size='icon'
            variant='ghost'
            disabled={loading}
            title={isDeleted ? 'Recover' : 'Delete'}
            aria-label={`${isDeleted ? 'Recover' : 'Delete'} ${title}`}
            className={`h-8 w-8 shrink-0 text-muted-foreground ${isDeleted ? 'hover:text-green-600' : 'hover:text-red-600'}`}
          >
            {isDeleted ? <RotateCcw className='h-4 w-4' /> : <Trash2 className='h-4 w-4' />}
          </Button>
        </AlertDialougBox>
      </div>
    </motion.article>
  )
}

export default ProjectCard
