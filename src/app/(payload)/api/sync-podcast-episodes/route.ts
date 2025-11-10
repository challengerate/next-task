import { NextRequest, NextResponse } from 'next/server'
import rssParser from 'rss-parser'
import { getPayload } from 'payload'
import config from '@payload-config'
import { headers } from 'next/headers'

type PodcastFeedItem = {
  title: string
  guid: string
  pubDate: string
  link: string
  contentSnippet?: string
  content?: string
}

/**
 * POST /api/sync-podcast-episodes
 * Body: { feedUrl: string }
 * Auth: Bearer token required
 */
export async function POST(req: NextRequest) {
  try {
    const payload = await getPayload({ config })
    const headersList = await headers()
    const authHeader = headersList.get('authorization')

    if (!authHeader) {
      return NextResponse.json({ error: 'Unauthorized - Missing Authorization header' }, { status: 401 })
    }

    // Verify user authentication
    const authHeaders = new Headers()
    authHeaders.set('authorization', authHeader)
    const { user } = await payload.auth({ headers: authHeaders })

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized - Invalid token' }, { status: 401 })
    }

    // Parse request body
    const { feedUrl } = await req.json()
    if (!feedUrl) {
      return NextResponse.json({ error: 'Missing feedUrl in request body' }, { status: 400 })
    }

    // Parse RSS feed
    const parser = new rssParser()
    let feed
    try {
      feed = await parser.parseURL(feedUrl)
    } catch (error) {
      console.error('RSS parsing error:', error)
      return NextResponse.json({ error: 'Failed to parse RSS feed. Check the URL.' }, { status: 400 })
    }

    const items = feed.items as PodcastFeedItem[]

    // Fetch existing GUIDs from Payload
    const existing = await payload.find({
      collection: 'podcast-episodes',
      limit: 1000,
      depth: 0,
    })

    const existingGuids = new Set(existing.docs.map((doc: any) => doc.podigeeGuid))

    // Find new episodes
    const newEpisodes = items.filter((item: PodcastFeedItem) => !existingGuids.has(item.guid))

    // Insert new ones
    const created: any[] = []
    for (const item of newEpisodes) {
      try {
        const doc = await payload.create({
          collection: 'podcast-episodes',
          data: {
            title: item.title,
            podigeeGuid: item.guid,
            pubDate: item.pubDate ? new Date(item.pubDate).toISOString() : new Date().toISOString(),
            link: item.link,
            description: item.contentSnippet || item.content || '',
          },
        })
        created.push(doc)
      } catch (err) {
        console.error('Error creating episode:', err)
      }
    }

    return NextResponse.json({
      message: `Sync completed`,
      totalFetched: items.length,
      newInserted: created.length,
      created,
    })
  } catch (err: any) {
    console.error(err)
    return NextResponse.json({ error: err.message || 'Server error' }, { status: 500 })
  }
}
