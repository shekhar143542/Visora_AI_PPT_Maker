'use server'

import { client } from '@/lib/prisma'
import { currentUser } from '@clerk/nextjs/server'
import OpenAI from 'openai'
import { aiErrorMessage, createImage } from '@/lib/deck/ai'
import { remember, rightsFor, SWITCHED_OFF } from '@/lib/access'
import { LIMIT_MESSAGE } from '@/lib/plan'
import { giveBack, take } from '@/lib/usage'

const account = async () => {
    const user = await currentUser()
    return user && client.user.findUnique({ where: { clerkId: user.id } })
}

export const generateCreativePrompt = async (userPrompt: string, requested: number = 6) => {
    const user = await account()
    if (!user) return { status: 401, error: 'Please sign in again.' }
    if (typeof userPrompt !== 'string' || !userPrompt.trim()) return { status: 400, error: 'Describe your presentation first.' }
    const slideCount = Math.max(1, Math.min((await rightsFor(user)).limits.slides ?? 30, Math.floor(Number(requested)) || 6))
    if (!(await take(user, 'outlines'))) return { status: 403, error: LIMIT_MESSAGE.outlines }

    const openai = new OpenAI({
        apiKey: process.env.OPENAI_API_KEY,
    })

    const finalPrompt = `
    Create a coherent and relevant outline for the following prompt: ${userPrompt.trim().slice(0, 4000)}.
    The outline should consist of exactly ${slideCount} points, with each point written as a single sentence.
    Ensure the outline is well-structured and directly related to the topic. 
    Return the output in the following JSON format:
  
    {
      "outlines": [
        "Point 1",
        "Point 2",
        "Point 3",
        "Point 4",
        "Point 5",
        "Point 6"
      ]
    }
  
    IMPORTANT: Return ONLY the JSON object. Do not wrap it in markdown code blocks or include any other text or explanations outside the JSON.
    `

    try {
        const completion = await openai.chat.completions.create({
            model: 'gpt-4o',
            messages: [
                {
                    role: 'system',
                    content:
                        'You are a helpful AI that generates outlines for presentations. Always return your response as valid JSON without any markdown formatting or code blocks.',
                },
                {
                    role: 'user',
                    content: finalPrompt,
                },
            ],
            max_tokens: 1000,
            temperature: 0.0,
        })

        const responseContent = completion.choices[0].message?.content
        if (responseContent) {
            try {
                // Remove markdown code blocks if present
                const cleanedContent = responseContent.replace(/```json|```/g, '').trim()
                const jsonResponse = JSON.parse(cleanedContent)
                await remember(user.id, 'outline')
                return { status: 200, data: jsonResponse }
            } catch (error) {
                await giveBack(user, 'outlines')
                console.error('Invalid JSON received:', responseContent, error)
                return { status: 500, error: 'Invalid JSON format received from AI' }
            }
        }

        await giveBack(user, 'outlines')
        return { status: 400, error: 'No content generated' }
    } catch (error) {
        await giveBack(user, 'outlines')
        console.error('🔴 ERROR', error)
        return { status: 500, error: aiErrorMessage(error) }
    }
}

/** One picture for the editor's image dialog. */
export const generateSlideImage = async (prompt: string): Promise<{ status: number; data?: string; error?: string }> => {
    if (!prompt?.trim()) return { status: 400, error: 'Describe the image first.' }
    try {
        const user = await account()
        if (!user) return { status: 401, error: 'Please sign in again.' }
        const rights = await rightsFor(user)
        if (!rights.features.images) return { status: 403, error: rights.premium ? SWITCHED_OFF : 'Creating images with AI is part of Premium.' }
        const data = await createImage(prompt)
        await remember(user.id, 'image')
        return { status: 200, data }
    } catch (error) {
        console.error('🔴 ERROR', error)
        return { status: 500, error: aiErrorMessage(error) }
    }
}
