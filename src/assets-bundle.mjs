// Static asset server for official Taskmarket brand kit fonts, unmodified lockup/mark,
// and per-view 1200x630 Open Graph PNG share cards.
// Served from our own origin with 7-day immutable Edge caching (zero browser calls to external CDNs).

const ASSET_REF = '7431917';
const RAW_BASE = `https://raw.githubusercontent.com/mazhic87/taskmarket-live-visualizer/${ASSET_REF}/assets`;

export const ASSET_ROUTES = {
  '/assets/page.html': { path: '/page.html', mime: 'text/html; charset=utf-8' },
  '/assets/styles.css': { path: '/styles.css', mime: 'text/css; charset=utf-8' },
  '/assets/client.js': { path: '/client.js', mime: 'application/javascript; charset=utf-8' },
  '/assets/taskmarket-lockup.png': { path: '/brand/taskmarket-lockup.png', mime: 'image/png' },
  '/assets/taskmarket-mark.png': { path: '/brand/taskmarket-mark.png', mime: 'image/png' },
  '/assets/DepartureMono-Regular.woff2': { path: '/brand/DepartureMono-Regular.woff2', mime: 'font/woff2' },
  '/assets/InstrumentSerif-Regular.ttf': { path: '/brand/InstrumentSerif-Regular.ttf', mime: 'font/ttf' },
  '/assets/InstrumentSerif-Italic.ttf': { path: '/brand/InstrumentSerif-Italic.ttf', mime: 'font/ttf' },
  '/assets/InterTight-Variable.ttf': { path: '/brand/InterTight-Variable.ttf', mime: 'font/ttf' },
  '/og/overview.png': { path: '/og/overview.png', mime: 'image/png' },
  '/og/flow.png': { path: '/og/flow.png', mime: 'image/png' },
  '/og/swarm.png': { path: '/og/swarm.png', mime: 'image/png' },
  '/og/insights.png': { path: '/og/insights.png', mime: 'image/png' },
  '/og/posters.png': { path: '/og/posters.png', mime: 'image/png' },
  '/og/heatmap.png': { path: '/og/heatmap.png', mime: 'image/png' },
  '/og/feed.png': { path: '/og/feed.png', mime: 'image/png' },
};

const memAssetCache = new Map();

export async function serveStaticAsset(pathname, requestUrl) {
  const entry = ASSET_ROUTES[pathname];
  if (!entry) return null;

  // L1: isolate memory cache (instant on *.workers.dev and Node)
  if (memAssetCache.has(pathname)) {
    const cached = memAssetCache.get(pathname);
    return new Response(cached.bytes, {
      status: 200,
      headers: {
        'Content-Type': entry.mime,
        'Cache-Control': 'public, max-age=604800, immutable',
        'X-Content-Type-Options': 'nosniff',
        'X-Asset-Cache': 'HIT-MEM',
      },
    });
  }

  // L2: Cloudflare Edge Cache
  const hasCfCache = typeof caches !== 'undefined' && caches && caches.default;
  const cacheReq = new Request(requestUrl || `https://taskmarket-live.sage-ibis.workers.dev${pathname}`, { method: 'GET' });
  if (hasCfCache) {
    const hit = await caches.default.match(cacheReq);
    if (hit) return hit;
  }

  const upstream = await fetch(`${RAW_BASE}${entry.path}`, {
    headers: { 'User-Agent': 'taskmarket-live-visualizer/1.0' },
  });
  if (!upstream.ok) {
    return new Response('Asset unavailable', { status: 502 });
  }
  const bytes = new Uint8Array(await upstream.arrayBuffer());
  memAssetCache.set(pathname, { bytes });
  const resp = new Response(bytes, {
    status: 200,
    headers: {
      'Content-Type': entry.mime,
      'Cache-Control': 'public, max-age=604800, immutable',
      'X-Content-Type-Options': 'nosniff',
      'X-Asset-Cache': 'MISS',
    },
  });

  if (hasCfCache) {
    await caches.default.put(cacheReq, resp.clone());
  }
  return resp;
}
