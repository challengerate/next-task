import configPromise from '@payload-config'
import { getPayload } from 'payload'
import Parser from 'rss-parser'
import { NextRequest } from 'next/server'

// Type definitions for the request body
interface SyncRequest {
  feedUrl: string
  dryRun?: boolean
}

// Type definitions for RSS feed items
interface RSSItem {
  title?: string
  guid?: string
  pubDate?: string
  link?: string
  description?: string
}

// Type definitions for response
interface EpisodeResult {
  title: string
  podigeeGuid: string
  pubDate: string
  link: string
  status: 'inserted' | 'skipped' | 'error'
  error?: string
}

interface SyncResponse {
  success: boolean
  summary?: {
    totalInFeed: number
    newEpisodes: number
    skipped: number
    failed: number
  }
  newEpisodes?: EpisodeResult[]
  errors?: string[]
  dryRun?: boolean
  error?: string
  details?: string
}

// Helper function to validate URL
function isValidUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

// Helper function to log messages
function log(message: string, data?: unknown) {
  const timestamp = new Date().toISOString()
  console.log(`[${timestamp}] [sync-podcast-episodes] ${message}`, data || '')
}

// Helper function to validate RSS item has required fields
function isValidRSSItem(item: RSSItem): boolean {
  return !!(item.title && item.guid && item.pubDate && item.link)
}

export const POST = async (req: NextRequest) => {
  try {
    // Parse request body
    const body = (await req.json()) as SyncRequest

    // Validate required fields
    if (!body.feedUrl) {
      return Response.json(
        {
          success: false,
          error: 'Missing required field: feedUrl',
        } as SyncResponse,
        { status: 400 },
      )
    }

    // Validate URL format
    if (!isValidUrl(body.feedUrl)) {
      return Response.json(
        {
          success: false,
          error: 'Invalid RSS feed URL',
          details: 'URL must start with http:// or https://',
        } as SyncResponse,
        { status: 400 },
      )
    }

    const dryRun = body.dryRun ?? false

    log(`Starting sync for feed: ${body.feedUrl}`, { dryRun })

    // Get Payload instance
    const payload = await getPayload({
      config: configPromise,
    })

    // Check if user is authenticated
    const { user } = await payload.auth({ headers: req.headers })

    if (!user) {
      log('Unauthorized access attempt')
      return Response.json(
        {
          success: false,
          error: 'Unauthorized',
          details: 'You must be authenticated to use this endpoint',
        } as SyncResponse,
        { status: 401 },
      )
    }

    log(`User authenticated: ${user.email}`)

    // Parse RSS feed
    const parser = new Parser()
    let feed: Parser.Output<{ [key: string]: unknown }>

    try {
      feed = await parser.parseURL(body.feedUrl)
      log(`Feed parsed successfully. Found ${feed.items.length} episodes`)
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'
      log('Failed to parse RSS feed', { error: errorMessage })
      return Response.json(
        {
          success: false,
          error: 'Failed to parse RSS feed',
          details: errorMessage,
        } as SyncResponse,
        { status: 400 },
      )
    }

    // Process episodes
    const results: EpisodeResult[] = []
    const errors: string[] = []
    let newEpisodesCount = 0
    let skippedCount = 0
    let failedCount = 0

    for (const item of feed.items) {
      const rssItem = item as RSSItem

      // Validate required fields
      if (!isValidRSSItem(rssItem)) {
        const errorMsg = `Episode missing required fields: ${rssItem.title || 'Unknown'}`
        log(errorMsg, { item: rssItem })
        errors.push(errorMsg)
        failedCount++
        continue
      }

      try {
        // Check if episode already exists - using limit 1 for efficiency
        const existing = await payload.find({
          collection: 'podcast-episodes',
          where: {
            podigeeGuid: {
              equals: rssItem.guid,
            },
          },
          limit: 1,
        })

        if (existing.docs.length > 0) {
          // Episode already exists, skip
          log(`Episode already exists: ${rssItem.title}`)
          results.push({
            title: rssItem.title as string,
            podigeeGuid: rssItem.guid as string,
            pubDate: rssItem.pubDate as string,
            link: rssItem.link as string,
            status: 'skipped',
          })
          skippedCount++
        } else {
          // New episode
          if (!dryRun) {
            // Insert the episode
            await payload.create({
              collection: 'podcast-episodes',
              data: {
                title: rssItem.title as string,
                podigeeGuid: rssItem.guid as string,
                pubDate: rssItem.pubDate as string,
                link: rssItem.link as string,
                description: rssItem.description || '',
              },
            })
            log(`Episode inserted: ${rssItem.title}`)
          } else {
            log(`Dry run - would insert: ${rssItem.title}`)
          }

          results.push({
            title: rssItem.title as string,
            podigeeGuid: rssItem.guid as string,
            pubDate: rssItem.pubDate as string,
            link: rssItem.link as string,
            status: 'inserted',
          })
          newEpisodesCount++
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error'
        const errorMsg = `Failed to process episode: ${rssItem.title} - ${errorMessage}`
        log(errorMsg)
        errors.push(errorMsg)
        failedCount++

        results.push({
          title: rssItem.title as string,
          podigeeGuid: rssItem.guid as string,
          pubDate: rssItem.pubDate as string,
          link: rssItem.link as string,
          status: 'error',
          error: errorMessage,
        })
      }
    }

    // Prepare response
    const response: SyncResponse = {
      success: true,
      summary: {
        totalInFeed: feed.items.length,
        newEpisodes: newEpisodesCount,
        skipped: skippedCount,
        failed: failedCount,
      },
      newEpisodes: results.filter((r) => r.status === 'inserted'),
      errors,
      dryRun,
    }

    log('Sync completed', response.summary)

    return Response.json(response, { status: 200 })
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    log('Unexpected error during sync', { error: errorMessage })

    return Response.json(
      {
        success: false,
        error: 'Internal server error',
        details: errorMessage,
      } as SyncResponse,
      { status: 500 },
    )
  }
}
