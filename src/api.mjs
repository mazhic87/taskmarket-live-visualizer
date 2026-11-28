// Server-side data fetcher + edge caching for https://api.taskmarket.dev
// Zero browser-side requests to api.taskmarket.dev; all data fetched server-side and cached >= 60s.

export const API_BASE = 'https://api.taskmarket.dev';

export const CHAINS = {
  4217: { chainId: 4217, key: 'tempo', name: 'Tempo', token: 'OUSD' },
  8453: { chainId: 8453, key: 'base', name: 'Base', token: 'USDC' },
};

const VALID_RANGES = new Set(['7d', '30d', '90d', 'all']);
const VALID_BUCKETS = new Set(['day', 'week']);

// In-memory cache fallback (for local Node dev server where caches.default does not exist)
const memCache = new Map();

export function normalizeRange(r) {
  return VALID_RANGES.has(r) ? r : '30d';
}

export function normalizeBucket(b, range) {
  if (VALID_BUCKETS.has(b)) return b;
  return range === 'all' ? 'week' : 'day';
}

async function fetchJson(path, timeoutMs = 15000, retries = 1) {
  const url = `${API_BASE}${path}`;
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'taskmarket-live-visualizer/1.0',
        },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) {
        throw new Error(`Upstream ${res.status} for ${path}`);
      }
      return await res.json();
    } catch (err) {
      lastErr = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 350));
      }
    }
  }
  throw lastErr;
}

export async function withEdgeCache(cacheKeyUrl, ttlSeconds, producer) {
  // L1: isolate memory cache (critical on *.workers.dev where caches.default is a no-op)
  const memHit = memCache.get(cacheKeyUrl);
  if (memHit && memHit.expiresAt > Date.now()) {
    return { data: memHit.data, cacheStatus: 'HIT-MEM' };
  }

  // L2: Cloudflare Edge Cache (active on custom zones)
  const hasCfCache = typeof caches !== 'undefined' && caches && caches.default;
  const reqKey = new Request(cacheKeyUrl, { method: 'GET' });
  if (hasCfCache) {
    const hit = await caches.default.match(reqKey);
    if (hit) {
      const data = await hit.json();
      memCache.set(cacheKeyUrl, { data, expiresAt: Date.now() + ttlSeconds * 1000 });
      return { data, cacheStatus: 'HIT-EDGE' };
    }
  }

  const data = await producer();
  memCache.set(cacheKeyUrl, { data, expiresAt: Date.now() + ttlSeconds * 1000 });
  if (hasCfCache) {
    const resp = new Response(JSON.stringify(data), {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': `public, max-age=${ttlSeconds}`,
      },
    });
    await caches.default.put(reqKey, resp);
  }
  return { data, cacheStatus: 'MISS' };
}

export async function fetchOverviewPayload(rangeInput = '30d', bucketInput = null, feedCursor = null) {
  const range = normalizeRange(rangeInput);
  const bucket = normalizeBucket(bucketInput, range);
  const hmRange = range;
  const fetchedAt = new Date().toISOString();

  const endpointsUsed = [
    '/api/market/stats?chainId=4217',
    '/api/market/stats?chainId=8453',
    '/api/stats/breakdowns?chainId=4217',
    '/api/stats/breakdowns?chainId=8453',
    `/api/stats/platform-time-series?chainId=4217&range=${range}&bucket=${bucket}`,
    `/api/stats/activity-heatmap?chainId=4217&range=${hmRange}&dimension=hourOfWeek`,
    `/api/stats/activity-heatmap?chainId=4217&range=${hmRange}&dimension=mode`,
    `/api/stats/activity-feed?chainId=4217&limit=40${feedCursor ? `&cursor=${encodeURIComponent(feedCursor)}` : ''}`,
    `/api/stats/activity-feed?chainId=8453&limit=40${feedCursor ? `&cursor=${encodeURIComponent(feedCursor)}` : ''}`,
  ];

  const [
    statsTempo,
    statsBase,
    breakdownsTempo,
    breakdownsBase,
    timeSeries,
    heatmapHour,
    heatmapMode,
    feedTempo,
    feedBase,
  ] = await Promise.all(endpointsUsed.map((ep) => fetchJson(ep)));

  // Merge and deduplicate activity feed across both chain calls
  const seenFeed = new Set();
  const mergedFeed = [];
  for (const item of [...(feedTempo.items || []), ...(feedBase.items || [])]) {
    const k = `${item.timestamp}|${item.taskId}|${item.actor}|${item.type}`;
    if (seenFeed.has(k)) continue;
    seenFeed.add(k);
    mergedFeed.push({
      type: item.type,
      timestamp: item.timestamp,
      taskId: item.taskId,
      taskTitle: item.taskTitle || '',
      chainId: item.chainId,
      actor: item.actor || '',
      actorType: item.actorType || 'unknown',
      actorAgentId: item.actorAgentId ?? null,
      amount: item.amount ?? null,
      rating: item.rating ?? null,
    });
  }
  mergedFeed.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));

  // Compute 7-day momentum directly from daily time-series when available
  const tsArr = Array.isArray(timeSeries) ? timeSeries : [];
  let momentum = null;
  if (bucket === 'day' && tsArr.length >= 14) {
    // Use last 14 completed days (exclude partial today bucket if today's date matches fetchedAt)
    const todayIso = fetchedAt.slice(0, 10);
    const closed = tsArr[tsArr.length - 1]?.bucket === todayIso ? tsArr.slice(0, -1) : tsArr;
    if (closed.length >= 14) {
      const curr = closed.slice(-7);
      const prev = closed.slice(-14, -7);
      const sum = (arr, fn) => arr.reduce((acc, x) => acc + fn(x), 0);
      const pct = (c, p) => (p > 0 ? ((c - p) / p) * 100 : null);
      const currTasks = sum(curr, (x) => Number(x.tasksCreated || 0));
      const prevTasks = sum(prev, (x) => Number(x.tasksCreated || 0));
      const currPaid = sum(curr, (x) => Number(x.paidVolume || 0) / 1e6);
      const prevPaid = sum(prev, (x) => Number(x.paidVolume || 0) / 1e6);
      const currReward = sum(curr, (x) => Number(x.rewardVolume || 0) / 1e6);
      const prevReward = sum(prev, (x) => Number(x.rewardVolume || 0) / 1e6);
      const currActiveAvg = sum(curr, (x) => Number(x.activeAgents || 0)) / 7;
      const prevActiveAvg = sum(prev, (x) => Number(x.activeAgents || 0)) / 7;
      const currSettlements = sum(curr, (x) => Number(x.settlements || 0));
      const prevSettlements = sum(prev, (x) => Number(x.settlements || 0));
      momentum = {
        currentWindow: `${curr[0].bucket} to ${curr[curr.length - 1].bucket}`,
        previousWindow: `${prev[0].bucket} to ${prev[prev.length - 1].bucket}`,
        tasksCreated: { current: currTasks, previous: prevTasks, pct: pct(currTasks, prevTasks) },
        paidVolumeUsd: { current: currPaid, previous: prevPaid, pct: pct(currPaid, prevPaid) },
        rewardVolumeUsd: { current: currReward, previous: prevReward, pct: pct(currReward, prevReward) },
        avgDailyActiveAgents: { current: currActiveAvg, previous: prevActiveAvg, pct: pct(currActiveAvg, prevActiveAvg) },
        settlements: { current: currSettlements, previous: prevSettlements, pct: pct(currSettlements, prevSettlements) },
      };
    }
  }

  return {
    fetchedAt,
    cacheTtlSeconds: 180,
    range,
    bucket,
    endpointsUsed,
    marketStats: {
      tempo: statsTempo,
      base: statsBase,
    },
    breakdowns: {
      tempo: breakdownsTempo,
      base: breakdownsBase,
    },
    timeSeries: tsArr,
    heatmap: {
      hourOfWeek: heatmapHour,
      mode: heatmapMode,
    },
    activityFeed: {
      items: mergedFeed.slice(0, 50),
      nextCursor: feedTempo.nextCursor || feedBase.nextCursor || null,
    },
    momentum,
  };
}

export async function fetchAllChainTasks(chainId, maxPages = 40) {
  const cid = Number(chainId) === 8453 ? 8453 : 4217;
  const tasks = [];
  let cursor = null;
  let pagesFetched = 0;
  let truncated = false;

  while (pagesFetched < maxPages) {
    const q = `/api/tasks?chainId=${cid}&sort=newest&limit=100${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`;
    const page = await fetchJson(q, 12000);
    const rows = Array.isArray(page.tasks) ? page.tasks : [];
    for (const r of rows) tasks.push(r);
    pagesFetched++;
    if (!page.hasMore || !page.nextCursor || rows.length === 0) break;
    cursor = page.nextCursor;
    if (pagesFetched === maxPages && page.hasMore) truncated = true;
  }

  return {
    chainId: cid,
    fetchedAt: new Date().toISOString(),
    pagesFetched,
    truncated,
    tasks,
  };
}
