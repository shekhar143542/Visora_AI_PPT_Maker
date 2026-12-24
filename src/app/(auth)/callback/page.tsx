import { onAuthenticateUser } from '@/actions/user'
import { ConnectionProblem } from '@/components/global/connection-problem'
import { redirect } from 'next/navigation'

export const dynamic = 'force-dynamic'

const AuthCallBackPage = async () => {
    const auth = await onAuthenticateUser()

    if (auth.user) redirect('/dashboard')
    // Clerk sends signed-in people straight back here, so only those who are signed out may go to sign in.
    if (auth.status === 403) redirect('/sign-in')
    return <ConnectionProblem />
}

export default AuthCallBackPage
