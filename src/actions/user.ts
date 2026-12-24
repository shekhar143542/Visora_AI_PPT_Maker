'use server'

import {client} from "@/lib/prisma"
import { currentUser } from "@clerk/nextjs/server"
import { rightsFor } from "@/lib/access"
import { planOf } from "@/lib/usage"

export const onAuthenticateUser = async () => {

    try{
        const user =  await currentUser()
        if(!user){
            return {status: 403}
        } 

        const userExists = await client.user.findUnique({
            where: {
                clerkId: user.id,
            },

            include: {
                PurchasedProjects: {
                    select: {
                        id: true,
                    }
                }
            }
        })

        if(userExists){
            // Paused by the admin: signed in, but nothing can be opened or changed.
            if ((await rightsFor(userExists)).paused) return {status: 423}
            return {
                status: 200,
                user: userExists,
            }
        }

        const newUser = await client.user.create({

            data: {
                clerkId: user.id,
                email: user.emailAddresses[0].emailAddress,
                name: user.firstName + ' ' + user.lastName,
                profileImage:user.imageUrl,
               
            }
        })

        if(newUser){
            return {
                status: 201,
                user: newUser,
            }
        }
        else{
            return {
                status: 400
            }
        }
    } catch (error) {
         console.warn('Reading the account failed', error instanceof Error ? error.message.trim().split('\n').pop() : error)
         return {   
            status: 500,
            message: 'Internal server error'
         }
        }

}

/** The signed-in user's plan and what is left of it. */
export const getMyPlan = async () => {
    const { user } = await onAuthenticateUser();
    return user ? planOf(user).catch(() => null) : null;
}
