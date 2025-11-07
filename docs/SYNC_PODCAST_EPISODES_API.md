# Sync Podcast Episodes API

This endpoint allows authenticated users to sync podcast episodes from an RSS feed to the database.

## Endpoint

`POST /api/sync-podcast-episodes`

## Authentication

This endpoint requires authentication. Only authenticated users can access it.

## Request Body

```json
{
  "feedUrl": "https://transformation-inside-out.podigee.io/feed/mp3",
  "dryRun": false
}
```

### Parameters

- **feedUrl** (required): The URL of the RSS feed to sync. Must be a valid HTTP or HTTPS URL.
- **dryRun** (optional, default: false): When `true`, returns what would be synced without actually inserting episodes into the database.

## Response Format

### Success Response

```json
{
  "success": true,
  "summary": {
    "totalInFeed": 45,
    "newEpisodes": 3,
    "skipped": 42,
    "failed": 0
  },
  "newEpisodes": [
    {
      "title": "Episode 45: Transformation Stories",
      "podigeeGuid": "post-45-transformation",
      "pubDate": "2025-05-10T12:00:00.000Z",
      "link": "https://example.com/episode-45",
      "status": "inserted"
    }
  ],
  "errors": [],
  "dryRun": false
}
```

### Error Response

```json
{
  "success": false,
  "error": "Invalid RSS feed URL",
  "details": "Failed to parse feed: Connection timeout"
}
```

## Field Mapping

The endpoint maps RSS feed fields to the `podcast-episodes` collection as follows:

| RSS Feed Field    | Collection Field | Required |
|-------------------|------------------|----------|
| `item.title`      | `title`          | Yes      |
| `item.guid`       | `podigeeGuid`    | Yes      |
| `item.pubDate`    | `pubDate`        | Yes      |
| `item.link`       | `link`           | Yes      |
| `item.description`| `description`    | No       |

## Duplicate Detection

The endpoint uses the `podigeeGuid` field to detect duplicate episodes. If an episode with the same `podigeeGuid` already exists in the database, it will be skipped (not updated).

## Error Handling

The endpoint handles various error scenarios:

- **Missing feedUrl**: Returns 400 Bad Request
- **Invalid URL format**: Returns 400 Bad Request with details
- **Failed to parse RSS feed**: Returns 400 Bad Request with parsing error details
- **Unauthorized access**: Returns 401 Unauthorized
- **Individual episode failures**: Continues processing other episodes and reports partial success

## Dry Run Mode

When `dryRun: true`, the endpoint:
- Fetches and parses the RSS feed
- Checks for duplicates
- Returns what would be inserted
- Does NOT insert any episodes into the database

This is useful for:
- Testing the feed before syncing
- Previewing new episodes
- Validating the RSS feed structure

## Example Usage

### Using cURL

```bash
# Dry run to preview what would be synced
curl -X POST http://localhost:3000/api/sync-podcast-episodes \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "feedUrl": "https://transformation-inside-out.podigee.io/feed/mp3",
    "dryRun": true
  }'

# Actually sync the episodes
curl -X POST http://localhost:3000/api/sync-podcast-episodes \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "feedUrl": "https://transformation-inside-out.podigee.io/feed/mp3",
    "dryRun": false
  }'
```

### Using JavaScript/TypeScript

```typescript
const response = await fetch('/api/sync-podcast-episodes', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    feedUrl: 'https://transformation-inside-out.podigee.io/feed/mp3',
    dryRun: false,
  }),
})

const result = await response.json()

if (result.success) {
  console.log(`Synced ${result.summary.newEpisodes} new episodes`)
} else {
  console.error(`Sync failed: ${result.error}`)
}
```

## Logging

The endpoint logs important events:
- Sync start with feed URL and dry run mode
- User authentication
- Feed parsing results
- Episode insertions/skips
- Errors and failures
- Sync completion summary

All logs are prefixed with `[sync-podcast-episodes]` for easy filtering.

## Idempotency

The endpoint is idempotent - it's safe to call multiple times with the same feed URL. Existing episodes (matched by `podigeeGuid`) will be skipped, and only new episodes will be inserted.
