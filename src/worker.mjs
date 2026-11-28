// Cloudflare Worker entrypoint for Taskmarket Live Market Visualizer
// Read-only, zero wallet connection, zero tracking, server-side fetch & edge caching.

import {
  withEdgeCache,
  fetchOverviewPayload,
  fetchAllChainTasks,
  normalizeRange,
  normalizeBucket,
} from './api.mjs';
import { computeChainAnalytics } from './analytics.mjs';
import { serveStaticAsset } from './assets-bundle.mjs';
import { renderLiveShareCardSvg } from './share-card-svg.mjs';
import { renderHtmlPage } from './ui.mjs';

const REPO_URL = 'https://github.com/mazhic87/taskmarket-live-visualizer';

function jsonResponse(data, { ttl = 180, cacheStatus = 'MISS', status = 200 } = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': `public, max-age=${ttl}, stale-while-revalidate=${ttl * 3}`,
      'X-Cache-Status': cacheStatus,
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

async function getCachedOverview(origin, range, bucket, cursor) {
  const r = normalizeRange(range);
  const b = normalizeBucket(bucket, r);
  const key = `${origin}/__cache/overview/v1?range=${r}&bucket=${b}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`;
  return withEdgeCache(key, 180, () => fetchOverviewPayload(r, b, cursor));
}

async function getCachedChain(origin, chainId) {
  const cid = Number(chainId) === 8453 ? 8453 : 4217;
  const key = `${origin}/__cache/chain/v1?chainId=${cid}`;
  return withEdgeCache(key, 600, async () => {
    const raw = await fetchAllChainTasks(cid, 42);
    return computeChainAnalytics(raw);
  });
}

export default {
  async fetch(request) {
    try {
      const url = new URL(request.url);
      const { pathname, searchParams, origin } = url;

      if (request.method !== 'GET' && request.method !== 'HEAD') {
        return new Response('Method Not Allowed', { status: 405 });
      }

      // 1. Static bundled assets (/assets/* and /og/*.png)
      const staticResp = await serveStaticAsset(pathname, request.url);
      if (staticResp) return staticResp;

      // 2. Health endpoint
      if (pathname === '/health') {
        return jsonResponse({
          ok: true,
          service: 'taskmarket-live-visualizer',
          readOnly: true,
          chains: [4217, 8453],
          repo: REPO_URL,
          timestamp: new Date().toISOString(),
        }, { ttl: 60, cacheStatus: 'BYPASS' });
      }

      // 3. Server-fetched overview API (9 upstream subrequests, cached 180s)
      if (pathname === '/api/overview') {
        const range = searchParams.get('range') || '30d';
        const bucket = searchParams.get('bucket') || null;
        const cursor = searchParams.get('cursor') || null;
        const { data, cacheStatus } = await getCachedOverview(origin, range, bucket, cursor);
        return jsonResponse(data, { ttl: 180, cacheStatus });
      }

      // 4. Server-fetched per-chain full task analytics (cached 600s)
      if (pathname === '/api/chain') {
        const chainParam = searchParams.get('chainId') || searchParams.get('chain') || '4217';
        const cid = (chainParam === 'base' || chainParam === '8453') ? 8453 : 4217;
        const { data, cacheStatus } = await getCachedChain(origin, cid);
        return jsonResponse(data, { ttl: 600, cacheStatus });
      }

      // 5. Live SVG share card per view (/card/:view.svg?chain=all|tempo|base)
      const cardMatch = pathname.match(/^\/card\/([a-z]+)\.svg$/);
      if (cardMatch) {
        const view = cardMatch[1];
        const chain = searchParams.get('chain') || 'all';
        const range = searchParams.get('range') || '30d';
        const [{ data: overview }, { data: tempo }, { data: base }] = await Promise.all([
          getCachedOverview(origin, range, null, null),
          getCachedChain(origin, 4217),
          getCachedChain(origin, 8453),
        ]);
        const svg = renderLiveShareCardSvg({ view, chain, overview, tempo, base });
        return new Response(svg, {
          status: 200,
          headers: {
            'Content-Type': 'image/svg+xml; charset=utf-8',
            'Cache-Control': 'public, max-age=180, stale-while-revalidate=600',
            'X-Content-Type-Options': 'nosniff',
          },
        });
      }

      // 6. Main HTML dashboard (SSR injects cached live overview for instant first paint + exact OG card per view)
      if (pathname === '/' || pathname === '/index.html') {
        const view = searchParams.get('view') || 'overview';
        const chain = searchParams.get('chain') || 'all';
        const range = normalizeRange(searchParams.get('range') || '30d');
        const bucket = normalizeBucket(searchParams.get('bucket') || null, range);

        let initialOverview = null;
        try {
          const res = await getCachedOverview(origin, range, bucket, null);
          initialOverview = res.data;
        } catch {
          // Client gracefully retries /api/overview if transient upstream error
        }

        const html = await renderHtmlPage({
          origin,
          repoUrl: REPO_URL,
          view,
          chain,
          range,
          bucket,
          initialOverview,
        });

        return new Response(html, {
          status: 200,
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'public, max-age=60, stale-while-revalidate=180',
            'X-Content-Type-Options': 'nosniff',
            'Referrer-Policy': 'no-referrer',
          },
        });
      }

      return new Response('Not Found', { status: 404 });
    } catch (err) {
      return jsonResponse(
        { ok: false, error: err?.message || 'Internal error' },
        { ttl: 0, cacheStatus: 'ERROR', status: 502 },
      );
    }
  },
};
