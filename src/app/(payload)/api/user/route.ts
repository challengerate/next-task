import { getPayload } from 'payload'
import configPromise from '@payload-config'

export const POST = async (req: Request) => {
  try {
    const payload = await getPayload({
      config: await configPromise,
    })

    const body = await req.json()

    const user = await payload.create({
      collection: 'users', 
      data: {
        email: body.email,
        password: body.password,
      },
    })

    return new Response(JSON.stringify(user), {
      status: 201,
      headers: { 'Content-Type': 'application/json' },
    })
  } catch (error: any) {
    console.error('Error creating user:', error)
    return new Response(
      JSON.stringify({ error: error.message || 'Internal server error' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    )
  }
}
