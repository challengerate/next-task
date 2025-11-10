import { getPayload } from 'payload'
import configPromise from '@payload-config'

export const GET = async (req: Request) => {
  try {
    const payload = await getPayload({
      config: await configPromise,
    })

    const { user } = await payload.auth(req)
    if (!user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    const now = new Date().toISOString()

    const [seminarsRes, webinarsRes] = await Promise.all([
      payload.find({ collection: 'seminars', depth: 0 }),
      payload.find({ collection: 'webinars', depth: 0 }),
    ])

    const seminars =
      seminarsRes.docs.flatMap((seminar: any) =>
        (seminar.dates || [])
          .filter((d: any) => new Date(d.startDate) > new Date(now))
          .map((d: any) => ({
            title: seminar.title,
            startDate: d.startDate,
            endDate: d.endDate,
            doc: {
              relationTo: 'seminars',
              value: seminar.id,
            },
          })),
      ) || []

    const webinars =
      webinarsRes.docs.flatMap((webinar: any) =>
        (webinar.dates || [])
          .filter((d: any) => new Date(d.startDate) > new Date(now))
          .map((d: any) => ({
            title: webinar.title,
            startDate: d.startDate,
            endDate: d.endDate,
            doc: {
              relationTo: 'webinars',
              value: webinar.id,
            },
          })),
      ) || []

    const allEvents = [...seminars, ...webinars].sort(
      (a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime(),
    )

    return new Response(JSON.stringify(allEvents, null, 2), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  } catch (error: any) {
    console.error('Error fetching events:', error)
    return new Response(
      JSON.stringify({ error: error.message || 'Internal Server Error' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    )
  }
}
