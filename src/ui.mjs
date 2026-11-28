// Lightweight SSR renderer for Taskmarket Live Market Visualizer.
// Loads the static editorial HTML template from edge cache and injects live metadata + SSR KPIs.

import { serveStaticAsset } from './assets-bundle.mjs';

const VIEW_META = {
  overview: {
    title: 'Taskmarket Live Market Visualizer — Tempo & Base',
    desc: 'Live headline stats, daily active agents, payouts, mode breakdowns and both chains from api.taskmarket.dev.',
  },
  flow: {
    title: 'Capital Flow — Taskmarket Live Market Visualizer',
    desc: 'Trace OUSD and USDC flowing from top posters through task modes to settled winners or expired returns.',
  },
  swarm: {
    title: 'Swarm Convergence — Taskmarket Live Market Visualizer',
    desc: 'Every open Taskmarket bounty mapped by reward size, submission crowding and remaining window.',
  },
  insights: {
    title: 'Market Diagnostics — Taskmarket Live Market Visualizer',
    desc: 'Poster concentration, expired and cancelled attrition, Tempo vs Base structure and 7-day momentum.',
  },
  posters: {
    title: 'Distinct Posters Weekly — Taskmarket Live Market Visualizer',
    desc: 'Distinct task posters per week (new vs returning) computed directly from Tempo and Base task lists.',
  },
  heatmap: {
    title: 'Activity Heatmap & Breakdowns — Taskmarket Live Market Visualizer',
    desc: 'UTC hour-of-week activity intensity, mode over time and status breakdowns across Taskmarket.',
  },
  feed: {
    title: 'Live Activity Feed — Taskmarket Live Market Visualizer',
    desc: 'Recent submissions, claims and payouts across Tempo (OUSD) and Base (USDC), cached at the edge.',
  },
};

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtInt(n) {
  return Number.isFinite(Number(n)) ? Number(n).toLocaleString('en-US') : '—';
}

export async function renderHtmlPage({ origin, repoUrl, view, chain, range, bucket, initialOverview }) {
  const safeView = VIEW_META[view] ? view : 'overview';
  const safeChain = ['all', 'tempo', 'base'].includes(chain) ? chain : 'all';
  const meta = VIEW_META[safeView];
  const canonical = `${origin}/?view=${safeView}&chain=${safeChain}&range=${range}`;
  const ogImg = `${origin}/og/${safeView}.png`;

  const stT = initialOverview?.marketStats?.tempo;
  const stB = initialOverview?.marketStats?.base;
  const asOfStr = initialOverview?.fetchedAt
    ? initialOverview.fetchedAt.slice(0, 16).replace('T', ' ') + ' UTC'
    : 'Loading live snapshot…';

  const bootJson = JSON.stringify({
    view: safeView,
    chain: safeChain,
    range,
    bucket,
    origin,
    repoUrl,
    initialOverview: initialOverview || null,
  }).replace(/</g, '\\u003c');

  const tplResp = await serveStaticAsset('/assets/page.html', `${origin}/assets/page.html`);
  if (!tplResp || !tplResp.ok) {
    throw new Error('Failed to load page.html template');
  }
  let html = await tplResp.text();

  const map = {
    __TITLE__: esc(meta.title),
    __DESC__: esc(meta.desc),
    __CANONICAL__: esc(canonical),
    __OG_IMG__: esc(ogImg),
    __ASOF__: esc(asOfStr),
    __REPO_URL__: esc(repoUrl),
    __KPI_REG__: fmtInt(stT?.registeredWorkers),
    __KPI_A7D__: fmtInt(stT?.activeAgents7d),
    __KPI_W7D__: fmtInt(stT?.activeWorkers7d),
    __KPI_OPEN__: fmtInt(stT?.openTasks),
    __KPI_PAID__: stT && stB ? `${fmtInt(stT.paidWorkers)} / ${fmtInt(stB.paidWorkers)}` : '—',
    __T_PAID__: fmtInt(stT?.paidWorkers),
    __T_WALLETS__: fmtInt(stT?.activeWallets),
    __B_PAID__: fmtInt(stB?.paidWorkers),
    __B_WALLETS__: fmtInt(stB?.activeWallets),
    __BOOT_JSON__: bootJson,
    __CH_ALL__: safeChain === 'all' ? ' active' : '',
    __CH_TEMPO__: safeChain === 'tempo' ? ' active' : '',
    __CH_BASE__: safeChain === 'base' ? ' active' : '',
    __R_7D__: range === '7d' ? ' active' : '',
    __R_30D__: range === '30d' ? ' active' : '',
    __R_90D__: range === '90d' ? ' active' : '',
    __R_ALL__: range === 'all' ? ' active' : '',
    __B_DAY__: bucket === 'day' ? ' active' : '',
    __B_WEEK__: bucket === 'week' ? ' active' : '',
    __V_OVERVIEW__: safeView === 'overview' ? ' active' : '',
    __V_FLOW__: safeView === 'flow' ? ' active' : '',
    __V_SWARM__: safeView === 'swarm' ? ' active' : '',
    __V_INSIGHTS__: safeView === 'insights' ? ' active' : '',
    __V_POSTERS__: safeView === 'posters' ? ' active' : '',
    __V_HEATMAP__: safeView === 'heatmap' ? ' active' : '',
    __V_FEED__: safeView === 'feed' ? ' active' : '',
  };

  for (const [k, v] of Object.entries(map)) {
    html = html.split(k).join(v);
  }
  return html;
}
