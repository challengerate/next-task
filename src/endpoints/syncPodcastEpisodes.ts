import Parser from 'rss-parser'
import { Access, Endpoint } from 'payload'

const parser = new Parser()

export const syncPodcastEpisodes: Endpoint = {
  path: '/sync-podcast-episodes',
  method: 'post',
  handler: async (req, res, next) => {
    try {
      const { feedUrl } = req.body
      if (!feedUrl) {
        return res.status(400).json({ error: 'feedUrl is required' })
      }

      const feed = await parser.parseURL(feedUrl)
      const payload = req.payload

      for (const item of feed.items) {
        const existing = await payload.find({
          collection: 'podcast-episodes',
          where: {
            guid: { equals: item.guid },
          },
        })

        if (existing.totalDocs === 0) {
          await payload.create({
            collection: 'podcast-episodes',
            data: {
              title: item.title,
              description: item.contentSnippet,
              audioUrl: item.enclosure?.url || '',
              guid: item.guid,
              publishedAt: item.pubDate ? new Date(item.pubDate) : null,
            },
          })
        }
      }

      res.status(200).json({ success: true, message: 'Feed synced successfully' })
    } catch (err) {
      console.error(err)
      res.status(500).json({ error: 'Failed to sync feed' })
    }
  },
}
