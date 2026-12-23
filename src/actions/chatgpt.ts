'use server'

import { client } from '@/lib/prisma'
import { currentUser } from '@clerk/nextjs/server'
import OpenAI from 'openai'
import { aiErrorMessage, createImage, illustrate, writeSlides } from '@/lib/deck/ai'
import { buildSlide } from '@/lib/deck/layouts'

export const generateCreativePrompt = async (userPrompt: string, slideCount: number = 6) => {
    const openai = new OpenAI({
        apiKey: process.env.OPENAI_API_KEY,
    })

    const finalPrompt = `
    Create a coherent and relevant outline for the following prompt: ${userPrompt}.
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
                return { status: 200, data: jsonResponse }
            } catch (error) {
                console.error('Invalid JSON received:', responseContent, error)
                return { status: 500, error: 'Invalid JSON format received from AI' }
            }
        }

        return { status: 400, error: 'No content generated' }
    } catch (error) {
        console.error('🔴 ERROR', error)
        return { status: 500, error: aiErrorMessage(error) }
    }
}

export const generateLayouts = async (projectId: string, theme: string) => {
    try {
        if (!projectId) {
            return { status: 400, error: 'Project ID is required' }
        }
        const user = await currentUser()
        if (!user) {
            return { status: 403, error: 'User not authenticated' }
        }

        const userExist = await client.user.findUnique({
            where: { clerkId: user.id },
        })

        if (!userExist || !userExist.subscription) {
            return {
                status: 403,
                error: !userExist?.subscription
                    ? 'User does not have an active subscription'
                    : 'User not found in the database',
            }
        }

        const project = await client.project.findUnique({
            where: { id: projectId, isDeleted: false, userId: userExist.id },
        })

        if (!project) {
            return { status: 404, error: 'Project not found' }
        }

        if (!project.outlines || project.outlines.length === 0) {
            return { status: 400, error: 'Project does not have any outlines' }
        }

        console.log(`🟢 Generating layouts for ${project.outlines.length} outlines:`, project.outlines)
        const specs = await illustrate(await writeSlides(project.title, project.outlines))
        // Plain JSON: the database column and the browser both need it without undefined values.
        const slides = JSON.parse(JSON.stringify(specs.map(buildSlide)))

        await client.project.update({
            where: { id: projectId },
            data: { slides, themeName: theme },
        })

        return { status: 200, data: slides }
    } catch (error) {
        console.error('🔴 ERROR:', error)
        return { status: 500, error: aiErrorMessage(error) }
    }
}

/** One picture for the editor's image dialog. */
export const generateSlideImage = async (prompt: string): Promise<{ status: number; data?: string; error?: string }> => {
    if (!prompt?.trim()) return { status: 400, error: 'Describe the image first.' }
    const user = await currentUser()
    const account = user && (await client.user.findUnique({ where: { clerkId: user.id } }))
    if (!account?.subscription) return { status: 403, error: 'AI images need an active subscription.' }
    try {
        return { status: 200, data: await createImage(prompt) }
    } catch (error) {
        console.error('🔴 ERROR', error)
        return { status: 500, error: aiErrorMessage(error) }
    }
}
