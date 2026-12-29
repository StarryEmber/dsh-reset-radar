// Host half of reset-radar: fetch and cache the AI Radar reset RSS feed and
// serve a compact JSON snapshot to the Client over a same-origin route.
// Fetching here (rather than in the browser) avoids the feed's missing CORS
// headers and gives every session one shared cache.

export const name = 'reset-radar'
export const inject = ['webServer']

const DEFAULT_FEED_URL = 'https://airadar.day/zh/resets/feed.xml'
const ROUTE = '/plugin-reset-radar/feed'
const DEFAULT_CACHE_TTL_MS = 5 * 60 * 1000
const FETCH_TIMEOUT_MS = 15_000

function decodeEntities(text) {
  return text
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
}

function unwrap(raw) {
  let value = String(raw).trim()
  const cdata = /^<!\[CDATA\[([\s\S]*?)\]\]>$/.exec(value)
  if (cdata) value = cdata[1]
  return decodeEntities(value).trim()
}

function pick(block, tag) {
  const match = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`).exec(block)
  return match ? unwrap(match[1]) : ''
}

function stateOf(guid) {
  if (/:announced$/.test(guid)) return 'announced'
  if (/:confirmed$/.test(guid)) return 'confirmed'
  if (/:likely_completed$/.test(guid)) return 'likely'
  return 'unknown'
}

function providerOf(title) {
  const match = /^\[([^\]]+)\]/.exec(title)
  if (!match) return ''
  return match[1].replace(/\s*(?:额度重置|额度|重置|配额)$/, '').trim()
}

function parseFeed(xml) {
  const items = []
  const re = /<item>([\s\S]*?)<\/item>/g
  let match
  while ((match = re.exec(xml)) !== null) {
    const block = match[1]
    const title = pick(block, 'title')
    const link = pick(block, 'link')
    const rawDescription = pick(block, 'description')
    const sourceMatch = /^来源\s*[:：]\s*(https?:\/\/\S+)\s*$/m.exec(rawDescription)
    const sourceUrl = sourceMatch ? sourceMatch[1] : ''
    const description = rawDescription
      .split(/\r?\n/)
      .filter((line) => !/^(?:来源|状态)\s*[:：]/.test(line.trim()))
      .join('\n')
      .trim()
    const guid = pick(block, 'guid')
    const pubDate = pick(block, 'pubDate')
    const parsed = Date.parse(pubDate)
    const dateMatch = /(\d{4})-(\d{2})-(\d{2})/.exec(title)
    items.push({
      id: guid || `${title}|${pubDate}`,
      title,
      label: title.replace(/^\[[^\]]+\]\s*/, '').trim() || title,
      link,
      sourceUrl,
      description,
      guid,
      pubDate,
      timestamp: Number.isFinite(parsed) ? parsed : 0,
      state: stateOf(guid),
      provider: providerOf(title),
      date: dateMatch ? `${dateMatch[1]}-${dateMatch[2]}-${dateMatch[3]}` : '',
    })
  }
  items.sort((a, b) => b.timestamp - a.timestamp)
  return items
}

export function apply(ctx, config = {}) {
  const feedUrl = typeof config.feedUrl === 'string' && config.feedUrl.trim() !== ''
    ? config.feedUrl.trim()
    : DEFAULT_FEED_URL
  const ttlMs = Number.isFinite(config.cacheTtlMs) && config.cacheTtlMs >= 0
    ? config.cacheTtlMs
    : DEFAULT_CACHE_TTL_MS

  let snapshot = null // { fetchedAt, items, error }
  let lastGoodAt = 0
  let inflight = null

  async function load(force) {
    const fresh = lastGoodAt > 0 && Date.now() - lastGoodAt < ttlMs
    if (!force && snapshot !== null && snapshot.items.length > 0 && fresh) return snapshot
    if (inflight !== null) return inflight

    inflight = (async () => {
      try {
        const response = await fetch(feedUrl, {
          headers: {
            accept: 'application/rss+xml, application/xml;q=0.9, */*;q=0.5',
            'user-agent': 'dsh-reset-radar/1.0',
          },
          signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
          cache: 'no-store',
        })
        if (!response.ok) throw new Error(`feed responded HTTP ${response.status}`)
        const xml = await response.text()
        const items = parseFeed(xml)
        if (items.length === 0) throw new Error('feed contained no items')
        lastGoodAt = Date.now()
        snapshot = { fetchedAt: new Date(lastGoodAt).toISOString(), items, error: null }
      } catch (error) {
        const message = error instanceof Error && error.message ? error.message : String(error)
        if (snapshot !== null && snapshot.items.length > 0) {
          snapshot = { ...snapshot, error: message }
        } else {
          snapshot = { fetchedAt: null, items: [], error: message }
        }
      }
      return snapshot
    })()

    try {
      return await inflight
    } finally {
      inflight = null
    }
  }

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: ROUTE,
    handler: async (req, res) => {
      const method = String(req.method || 'GET').toUpperCase()
      if (method !== 'GET' && method !== 'HEAD') {
        res.writeHead(405, { allow: 'GET, HEAD', 'cache-control': 'no-store' })
        res.end()
        return
      }
      let force = false
      try {
        const url = new URL(String(req.url || ROUTE), 'http://dsh.invalid')
        force = url.searchParams.get('refresh') === '1'
      } catch {
        force = false
      }
      const data = await load(force)
      const body = Buffer.from(JSON.stringify({
        source: feedUrl,
        fetchedAt: data.fetchedAt,
        items: data.items,
        error: data.error,
      }), 'utf8')
      res.writeHead(200, {
        'content-type': 'application/json; charset=utf-8',
        'content-length': body.length,
        'cache-control': 'no-store',
      })
      if (method === 'HEAD') res.end()
      else res.end(body)
    },
  }), 'reset-radar: feed route')
}
