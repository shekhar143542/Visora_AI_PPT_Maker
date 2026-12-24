import { onAuthenticateUser } from '@/actions/user'
import { redirect } from 'next/navigation'
import React from 'react'
import { ConnectionProblem } from '@/components/global/connection-problem'
import { PAUSED_PAGE } from '@/components/global/paused'
import { PlanProvider } from '@/components/plan/PlanProvider'
import { rightsOf } from '@/lib/access-rules'
import { NOTHING_USED } from '@/lib/plan'
import { planOf } from '@/lib/usage'
export const dynamic = 'force-dynamic'

type props = {children: React.ReactNode}

const layout = async (prop: props) => {

    const auth = await onAuthenticateUser();

    if(!auth.user){
        if(auth.status === 403) redirect('/sign-in')
        if(auth.status === 423) return <ConnectionProblem {...PAUSED_PAGE} />
        return <ConnectionProblem />
    }

    const { user } = auth;
    const plan = await planOf(user).catch((e) => {
        console.error('Reading the plan failed', e);
        const { premium, features, limits } = rightsOf(user.subscription, null, {});
        return { premium, features, limits, used: NOTHING_USED };
    });
  return (
    <div  className='w-full min-h-screen'>
       <PlanProvider plan={plan}>{prop.children}</PlanProvider>
    </div>
  )
}

export default layout
