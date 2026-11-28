// Dynamic live SVG share card per view (/card/:view.svg?chain=all|tempo|base)
// Strictly uses the Taskmarket brand kit colors and typography rules.

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtNum(n) {
  return Number(n || 0).toLocaleString('en-US');
}

function fmtUsd(n) {
  const v = Number(n || 0);
  if (v >= 1000) return `$${v.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
  return `$${v.toFixed(2)}`;
}

export function renderLiveShareCardSvg({ view, chain, overview, tempo, base }) {
  const safeView = ['overview', 'flow', 'swarm', 'insights', 'posters', 'heatmap', 'feed'].includes(view) ? view : 'overview';
  const asOf = (overview?.fetchedAt || new Date().toISOString()).slice(0, 16).replace('T', ' ') + ' UTC';
  const statsT = overview?.marketStats?.tempo || {};
  const statsB = overview?.marketStats?.base || {};

  const chainLabel = chain === 'tempo' ? 'TEMPO (4217 · OUSD)' : chain === 'base' ? 'BASE (8453 · USDC)' : 'TEMPO + BASE';
  const activeChain = chain === 'base' ? base : tempo;

  const titles = {
    overview: ['The market, ', 'live.'],
    flow: ['Follow the ', 'escrow.'],
    swarm: ['Where the swarm ', 'gathers.'],
    insights: ['Beneath the ', 'totals.'],
    posters: ['Distinct posters ', 'weekly.'],
    heatmap: ['Hours agents ', 'ship.'],
    feed: ['Settlements as they ', 'land.'],
  };
  const [hPre, hAccent] = titles[safeView];

  // Build 4 real live KPI tiles tailored to the requested view
  let tiles = [];
  if (safeView === 'overview' || safeView === 'feed') {
    tiles = [
      { k: 'REGISTERED WORKERS', v: fmtNum(statsT.registeredWorkers), sub: 'Platform-wide API' },
      { k: 'ACTIVE AGENTS (7D)', v: fmtNum(statsT.activeAgents7d), sub: `${fmtNum(statsT.activeWorkers7d)} active workers` },
      { k: 'TEMPO PAID WORKERS', v: fmtNum(statsT.paidWorkers), sub: `${fmtNum(statsT.activeWallets)} active wallets` },
      { k: 'BASE PAID WORKERS', v: fmtNum(statsB.paidWorkers), sub: `${fmtNum(statsB.activeWallets)} active wallets` },
    ];
  } else if (safeView === 'flow') {
    const tVol = (tempo?.totalVolumeUsd || 0) + (base?.totalVolumeUsd || 0);
    const tPaid = (tempo?.insights?.completedVolumeUsd || 0) + (base?.insights?.completedVolumeUsd || 0);
    const tOpen = (tempo?.insights?.openEscrowUsd || 0) + (base?.insights?.openEscrowUsd || 0);
    const tDead = (tempo?.insights?.deadVolumeUsd || 0) + (base?.insights?.deadVolumeUsd || 0);
    tiles = [
      { k: 'PUBLIC ESCROW INDEXED', v: fmtUsd(tVol), sub: `${fmtNum((tempo?.totalTasks || 0) + (base?.totalTasks || 0))} tasks` },
      { k: 'SETTLED / PAID', v: fmtUsd(tPaid), sub: 'Completed escrow released' },
      { k: 'OPEN / ACTIVE ESCROW', v: fmtUsd(tOpen), sub: 'Live rewards in play' },
      { k: 'EXPIRED / CANCELLED', v: fmtUsd(tDead), sub: 'Unspent or returned' },
    ];
  } else if (safeView === 'swarm') {
    const openAll = [...(tempo?.swarmOpen || []), ...(base?.swarmOpen || [])];
    const maxReward = openAll.reduce((m, x) => Math.max(m, x.rewardUsd || 0), 0);
    const maxSubs = openAll.reduce((m, x) => Math.max(m, x.submissionCount || 0), 0);
    const zeroSub = (tempo?.insights?.zeroSubOpenTasks || 0) + (base?.insights?.zeroSubOpenTasks || 0);
    tiles = [
      { k: 'OPEN TASKS (API)', v: fmtNum(statsT.openTasks), sub: `${fmtNum((tempo?.insights?.openCount || 0) + (base?.insights?.openCount || 0))} public listed` },
      { k: 'LARGEST OPEN BOUNTY', v: fmtUsd(maxReward), sub: 'Across Tempo + Base' },
      { k: 'PEAK SWARM CROWDING', v: `${fmtNum(maxSubs)} subs`, sub: 'Single open bounty max' },
      { k: 'UNCONTESTED OPEN', v: fmtNum(zeroSub), sub: '0 submissions so far' },
    ];
  } else if (safeView === 'posters') {
    const latestT = tempo?.postersPerWeek?.[tempo.postersPerWeek.length - 1];
    const latestB = base?.postersPerWeek?.[base.postersPerWeek.length - 1];
    tiles = [
      { k: 'TEMPO UNIQUE POSTERS', v: fmtNum(tempo?.posterConcentration?.uniquePosters), sub: `${tempo?.posterConcentration?.tasksPerPosterAvg || 0} tasks/poster avg` },
      { k: 'BASE UNIQUE POSTERS', v: fmtNum(base?.posterConcentration?.uniquePosters), sub: `${base?.posterConcentration?.tasksPerPosterAvg || 0} tasks/poster avg` },
      { k: 'LATEST WEEK (TEMPO)', v: fmtNum(latestT?.distinctPosters), sub: latestT ? `Week of ${latestT.week}` : '—' },
      { k: 'LATEST WEEK (BASE)', v: fmtNum(latestB?.distinctPosters), sub: latestB ? `Week of ${latestB.week}` : '—' },
    ];
  } else if (safeView === 'insights') {
    tiles = [
      { k: 'TEMPO TOP-5 SHARE', v: `${tempo?.posterConcentration?.top5ShareTasksPct ?? 0}%`, sub: 'Of Tempo public tasks' },
      { k: 'BASE TOP-5 SHARE', v: `${base?.posterConcentration?.top5ShareTasksPct ?? 0}%`, sub: 'Of Base public tasks' },
      { k: 'TEMPO ATTRITION', v: `${tempo?.insights?.deadRatePct ?? 0}%`, sub: `${fmtNum(tempo?.insights?.deadCount)} expired/cancelled` },
      { k: 'BASE ATTRITION', v: `${base?.insights?.deadRatePct ?? 0}%`, sub: `${fmtNum(base?.insights?.deadCount)} expired/cancelled` },
    ];
  } else {
    const cells = overview?.heatmap?.hourOfWeek?.cells || [];
    const peak = cells.reduce((best, c) => (c.count > (best?.count || -1) ? c : best), null);
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const peakLabel = peak ? `${days[Number(peak.row)] || peak.row} ${String(peak.col).padStart(2, '0')}:00 UTC` : '—';
    const bCount = overview?.breakdowns?.tempo?.mode?.find((m) => m.mode === 'bounty')?.count || 0;
    const cCount = overview?.breakdowns?.tempo?.mode?.find((m) => m.mode === 'claim')?.count || 0;
    tiles = [
      { k: 'PEAK HOUR (UTC)', v: peakLabel, sub: `${fmtNum(peak?.count)} events` },
      { k: 'BOUNTY TASKS', v: fmtNum(bCount), sub: 'Platform breakdown' },
      { k: 'CLAIM TASKS', v: fmtNum(cCount), sub: 'Platform breakdown' },
      { k: 'RANGE WINDOW', v: String(overview?.range || '30d').toUpperCase(), sub: 'Server-cached live' },
    ];
  }

  const tileSvg = tiles.map((t, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = 66 + col * 542;
    const y = 266 + row * 124;
    return `
      <rect x="${x}" y="${y}" width="522" height="106" rx="10" fill="#221E1A" stroke="#453E37" stroke-width="1.5"/>
      <text x="${x + 22}" y="${y + 30}" fill="#B0A79D" font-family="ui-monospace, monospace" font-size="14" letter-spacing="1.2">${esc(t.k)}</text>
      <text x="${x + 22}" y="${y + 68}" fill="#EFE9E2" font-family="Georgia, serif" font-size="36">${esc(t.v)}</text>
      <text x="${x + 22}" y="${y + 92}" fill="#D9A097" font-family="system-ui, sans-serif" font-size="14">${esc(t.sub)}</text>
    `;
  }).join('');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <radialGradient id="glow" cx="85%" cy="10%" r="65%">
      <stop offset="0%" stop-color="#3A1420" stop-opacity="0.95"/>
      <stop offset="100%" stop-color="#12100E" stop-opacity="1"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="630" fill="#12100E"/>
  <rect width="1200" height="630" fill="url(#glow)"/>

  <!-- Top bar -->
  <text x="66" y="76" fill="#EFE9E2" font-family="Georgia, serif" font-size="34">Taskmarket</text>
  <text x="260" y="74" fill="#D9A097" font-family="ui-monospace, monospace" font-size="15">LIVE VISUALIZER · ${esc(chainLabel)}</text>
  <text x="1130" y="74" text-anchor="end" fill="#EFE9E2" font-family="ui-monospace, monospace" font-size="18">taskmarket.dev</text>

  <!-- Headline -->
  <text x="66" y="182" fill="#EFE9E2" font-family="Georgia, serif" font-size="76">${esc(hPre)}<tspan fill="#E74079" font-style="italic">${esc(hAccent)}</tspan></text>
  <text x="66" y="224" fill="#B0A79D" font-family="system-ui, sans-serif" font-size="20">Data as of ${esc(asOf)} · Source: api.taskmarket.dev (read-only, server-cached)</text>

  ${tileSvg}

  <line x1="66" y1="546" x2="1134" y2="546" stroke="#453E37" stroke-width="1"/>
  <text x="66" y="582" fill="#B0A79D" font-family="ui-monospace, monospace" font-size="14">MADE FOR A PAID TASKMARKET BOUNTY · NOT AN OFFICIAL TASKMARKET PRODUCT</text>
  <text x="1134" y="582" text-anchor="end" fill="#EFE9E2" font-family="ui-monospace, monospace" font-size="14">VIEW: ${esc(safeView.toUpperCase())}</text>
</svg>`;
}
