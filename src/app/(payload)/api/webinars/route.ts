import { getPayload } from 'payload'
import configPromise from '@payload-config'

export const GET = async () => {
  try {
    const payload = await getPayload({
      config: await configPromise,
    })

    const webinars = await payload.find({
      collection: 'webinars',
      sort: '-createdAt',
    })

    return new Response(JSON.stringify(webinars.docs), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  } catch (error: any) {
    console.error('Error fetching webinars:', error)
    return new Response(
      JSON.stringify({ error: error.message || 'Internal Server Error' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    )
  }
}


export const POST = async (req: Request) => {
  try {
    const payload = await getPayload({
      config: await configPromise,
    })

    let data
    try {
      data = await req.json()
    } catch {
      data = {}
    }

    const webinarData = {
      title:
        data.title ||
        `Webinar ${Math.floor(Math.random() * 1000)} — Future of Technology`,
      dates:
        data.dates ||
        [
          {
            startDate: new Date(Date.now() + 1000 * 60 * 60 * 48).toISOString(), 
            endDate: new Date(Date.now() + 1000 * 60 * 60 * 50).toISOString(), 
          },
        ],
    }

    const webinar = await payload.create({
      collection: 'webinars',
      data: webinarData,
    })

    return new Response(JSON.stringify(webinar), {
      status: 201,
      headers: { 'Content-Type': 'application/json' },
    })
  } catch (error: any) {
    console.error('Error creating webinar:', error)
    return new Response(
      JSON.stringify({ error: error.message || 'Internal Server Error' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    )
  }
}
