import { onAuthenticateUser } from '@/actions/user'
import { redirect } from 'next/navigation'
import React from 'react'
import { ConnectionProblem } from '@/components/global/connection-problem'
import { PlanProvider } from '@/components/plan/PlanProvider'
import { NOTHING_USED } from '@/lib/plan'
import { planOf } from '@/lib/usage'
export const dynamic = 'force-dynamic'

type props = {children: React.ReactNode}

const layout = async (prop: props) => {

    const auth = await onAuthenticateUser();

    if(!auth.user){
        if(auth.status === 403) redirect('/sign-in')
        return <ConnectionProblem />
    }

    const { user } = auth;
    const plan = await planOf(user).catch((e) => {
        console.error('Reading the plan failed', e);
        return { premium: !!user.subscription, used: NOTHING_USED };
    });
  return (
    <div  className='w-full min-h-screen'>
       <PlanProvider plan={plan}>{prop.children}</PlanProvider>
    </div>
  )
}

export default layout
