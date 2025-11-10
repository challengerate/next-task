

import { NextResponse } from 'next/server'
import { getPayload } from 'payload'
import configPromise from '@payload-config'

export async function GET(req: Request) {
  try {
    const payload = await getPayload({ config: configPromise })

    const authHeader = req.headers.get('authorization')
    if (!authHeader || !authHeader.startsWith('JWT ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { user } = await payload.auth({ headers: req.headers })
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const now = new Date()

    const seminars = await payload.find({
      collection: 'seminars',
      limit: 100,
    })

    const webinars = await payload.find({
      collection: 'webinars',
      limit: 100,
    })

    const seminarEvents = seminars.docs.flatMap((s) =>
      (s.dates || [])
        .filter((d) => new Date(d.startDate) > now)
        .map((d) => ({
          title: s.title,
          startDate: d.startDate,
          endDate: d.endDate,
          doc: {
            relationTo: 'seminars',
            value: s.id,
          },
        })),
    )

    const webinarEvents = webinars.docs.flatMap((w) =>
      (w.dates || [])
        .filter((d) => new Date(d.startDate) > now)
        .map((d) => ({
          title: w.title,
          startDate: d.startDate,
          endDate: d.endDate,
          doc: {
            relationTo: 'webinars',
            value: w.id,
          },
        })),
    )

    const allEvents = [...seminarEvents, ...webinarEvents].sort(
      (a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime(),
    )

    return NextResponse.json(allEvents)
  } catch (error) {
    console.error('Error in /api/events:', error)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}
