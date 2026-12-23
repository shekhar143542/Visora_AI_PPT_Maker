import React, { Suspense } from 'react'
import CreatePageSkeleton from './_components/CreatePage/CreatePageSkeleton'
import RenderPage from './_components/RenderPage'
import { onAuthenticateUser } from '@/actions/user'
import { redirect } from 'next/navigation'
import { left } from '@/lib/plan'
import { planOf } from '@/lib/usage'

type Props = {

}

const Page = async (props:Props) => {

  const checkUser = await onAuthenticateUser();

  if(!checkUser.user){
    redirect('/sign-in')
  }

  // Everything is used up: the dashboard shows why.
  if(left(await planOf(checkUser.user), 'created') < 1){
      redirect('/dashboard')
  }

  return (
   <main className='w-full h-full pt-6'>
         <Suspense fallback={<CreatePageSkeleton/>}>
        <RenderPage />
         </Suspense>
   </main>
  )
}

export default Page
