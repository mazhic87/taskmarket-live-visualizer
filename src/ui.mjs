// Server-rendered editorial HTML shell for Taskmarket Live Market Visualizer.
// Strictly obeys 0-TASKMARKET-BRAND-KIT.md: exact 9-color palette, self-hosted brand fonts,
// unmodified taskmarket-lockup.png, single magenta italic headline word, zero tracking, zero wallet connect.

import { CLIENT_JS } from './client.mjs';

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

export function renderHtmlPage({ origin, repoUrl, view, chain, range, bucket, initialOverview }) {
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

  // Safely embed initial server-fetched overview JSON for zero-spinner first paint
  const bootJson = JSON.stringify({
    view: safeView,
    chain: safeChain,
    range,
    bucket,
    origin,
    repoUrl,
    initialOverview: initialOverview || null,
  }).replace(/</g, '\\u003c');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(meta.title)}</title>
  <meta name="description" content="${esc(meta.desc)}">
  <link rel="canonical" href="${esc(canonical)}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Taskmarket Live Visualizer">
  <meta property="og:title" content="${esc(meta.title)}">
  <meta property="og:description" content="${esc(meta.desc)}">
  <meta property="og:url" content="${esc(canonical)}">
  <meta property="og:image" content="${esc(ogImg)}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(meta.title)}">
  <meta name="twitter:description" content="${esc(meta.desc)}">
  <meta name="twitter:image" content="${esc(ogImg)}">
  <link rel="icon" type="image/png" href="/assets/taskmarket-mark.png">
  <style>
    @font-face {
      font-family: 'Instrument Serif';
      src: url('/assets/InstrumentSerif-Regular.ttf') format('truetype');
      font-weight: 400;
      font-style: normal;
      font-display: swap;
    }
    @font-face {
      font-family: 'Instrument Serif';
      src: url('/assets/InstrumentSerif-Italic.ttf') format('truetype');
      font-weight: 400;
      font-style: italic;
      font-display: swap;
    }
    @font-face {
      font-family: 'Inter Tight';
      src: url('/assets/InterTight-Variable.ttf') format('truetype');
      font-weight: 100 900;
      font-style: normal;
      font-display: swap;
    }
    @font-face {
      font-family: 'Departure Mono';
      src: url('/assets/DepartureMono-Regular.woff2') format('woff2');
      font-weight: 400;
      font-style: normal;
      font-display: swap;
    }

    :root {
      --ground: #12100E;
      --maroon: #3A1420;
      --panel: #221E1A;
      --line: #453E37;
      --cream: #EFE9E2;
      --paper: #FFF6E8;
      --muted: #B0A79D;
      --magenta: #E74079;
      --salmon: #D9A097;
      --serif: 'Instrument Serif', Georgia, serif;
      --sans: 'Inter Tight', system-ui, -apple-system, sans-serif;
      --mono: 'Departure Mono', ui-monospace, SFMono-Regular, monospace;
    }

    * { box-sizing: border-box; }
    html { scroll-behavior: smooth; background: var(--ground); color: var(--cream); }
    body {
      margin: 0;
      min-height: 100vh;
      font-family: var(--sans);
      font-weight: 500;
      font-size: 15px;
      line-height: 1.5;
      color: var(--cream);
      background:
        radial-gradient(ellipse 70% 42% at 88% 0%, var(--maroon) 0%, rgba(58, 20, 32, 0) 68%),
        var(--ground);
      -webkit-font-smoothing: antialiased;
    }

    a { color: var(--salmon); text-decoration: none; }
    a:hover { color: var(--paper); text-decoration: underline; }

    .wrap { max-width: 1220px; margin: 0 auto; padding: 0 24px 80px; }

    /* Top brand header — preserves >= 1x clearspace around unmodified lockup */
    .topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 20px;
      padding: 32px 0 24px;
      border-bottom: 1px solid var(--line);
      flex-wrap: wrap;
    }
    .lockup-link { display: inline-flex; align-items: center; padding: 8px 0; }
    .lockup-img { height: 34px; width: auto; display: block; }
    .topbar-right {
      display: flex;
      align-items: center;
      gap: 16px;
      flex-wrap: wrap;
      font-family: var(--mono);
      font-size: 12px;
    }
    .addr-mono { color: var(--cream); letter-spacing: 0.04em; }
    .asof-pill {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 6px 12px;
      border-radius: 6px;
      background: var(--panel);
      border: 1px solid var(--line);
      color: var(--muted);
    }
    .asof-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: var(--salmon);
      flex-shrink: 0;
    }

    /* Hero */
    .hero { padding: 40px 0 28px; display: flex; flex-direction: column; gap: 12px; }
    .hero-kicker {
      font-family: var(--mono);
      font-size: 12px;
      letter-spacing: 0.08em;
      color: var(--salmon);
      text-transform: uppercase;
    }
    h1.hero-title {
      margin: 0;
      font-family: var(--serif);
      font-weight: 400;
      font-size: clamp(44px, 6.2vw, 76px);
      line-height: 1.02;
      letter-spacing: -0.01em;
      color: var(--cream);
    }
    h1.hero-title em {
      font-style: italic;
      color: var(--magenta);
    }
    .hero-sub {
      margin: 0;
      max-width: 680px;
      color: var(--muted);
      font-size: 16px;
      font-weight: 500;
    }

    /* Sticky control bar */
    .controls {
      position: sticky;
      top: 0;
      z-index: 30;
      margin: 8px -24px 28px;
      padding: 12px 24px;
      background: rgba(18, 16, 14, 0.94);
      backdrop-filter: blur(8px);
      border-top: 1px solid var(--line);
      border-bottom: 1px solid var(--line);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }
    .seg-group {
      display: inline-flex;
      background: var(--panel);
      border: 1px solid var(--line);
      border-radius: 8px;
      padding: 3px;
      gap: 2px;
      flex-wrap: wrap;
    }
    .seg-btn {
      appearance: none;
      border: 0;
      background: transparent;
      color: var(--muted);
      font-family: var(--mono);
      font-size: 12px;
      padding: 6px 11px;
      border-radius: 5px;
      cursor: pointer;
      transition: background 0.15s, color 0.15s;
    }
    .seg-btn:hover { color: var(--cream); }
    .seg-btn.active {
      background: var(--cream);
      color: var(--ground);
    }
    .view-nav {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    .nav-pill {
      font-family: var(--mono);
      font-size: 11.5px;
      padding: 6px 10px;
      border-radius: 6px;
      border: 1px solid var(--line);
      background: var(--panel);
      color: var(--muted);
      cursor: pointer;
      text-decoration: none;
    }
    .nav-pill:hover, .nav-pill.active {
      border-color: var(--salmon);
      color: var(--paper);
      text-decoration: none;
    }

    /* Sections & panels */
    section.block { margin-bottom: 42px; scroll-margin-top: 76px; }
    .sec-head {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 16px;
      margin-bottom: 16px;
      flex-wrap: wrap;
    }
    .sec-title-wrap { display: flex; flex-direction: column; gap: 4px; }
    .sec-tag {
      font-family: var(--mono);
      font-size: 11px;
      letter-spacing: 0.08em;
      color: var(--salmon);
      text-transform: uppercase;
    }
    .sec-title {
      margin: 0;
      font-family: var(--sans);
      font-weight: 600;
      font-size: 22px;
      color: var(--cream);
      letter-spacing: -0.01em;
    }
    .sec-sub { margin: 0; color: var(--muted); font-size: 14px; }
    .sec-actions { display: inline-flex; gap: 8px; align-items: center; flex-wrap: wrap; }

    .btn-ghost {
      appearance: none;
      border: 1px solid var(--line);
      background: var(--panel);
      color: var(--cream);
      font-family: var(--mono);
      font-size: 11.5px;
      padding: 6px 11px;
      border-radius: 6px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .btn-ghost:hover { border-color: var(--salmon); color: var(--paper); text-decoration: none; }

    .panel {
      background: var(--panel);
      border: 1px solid var(--line);
      border-radius: 12px;
      padding: 20px;
    }
    .grid-4 { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
    .grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
    .grid-3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }

    .kpi-card {
      background: var(--panel);
      border: 1px solid var(--line);
      border-radius: 10px;
      padding: 16px 18px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .kpi-label {
      font-family: var(--mono);
      font-size: 11px;
      color: var(--muted);
      letter-spacing: 0.05em;
      text-transform: uppercase;
      display: flex;
      justify-content: space-between;
      gap: 8px;
    }
    .kpi-val {
      font-family: var(--mono);
      font-size: 28px;
      color: var(--paper);
      line-height: 1.1;
    }
    .kpi-note { font-size: 12.5px; color: var(--muted); }
    .badge {
      font-family: var(--mono);
      font-size: 10px;
      padding: 2px 6px;
      border-radius: 4px;
      border: 1px solid var(--line);
      color: var(--salmon);
      background: var(--ground);
      white-space: nowrap;
    }

    /* Chain side-by-side cards */
    .chain-card-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 14px;
      padding-bottom: 10px;
      border-bottom: 1px solid var(--line);
    }
    .chain-name { font-size: 17px; font-weight: 600; color: var(--paper); }
    .chain-stats-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 12px;
    }
    .mini-stat-k { font-family: var(--mono); font-size: 10.5px; color: var(--muted); text-transform: uppercase; }
    .mini-stat-v { font-family: var(--mono); font-size: 18px; color: var(--cream); margin-top: 2px; }

    /* Charts & SVG wrappers */
    .chart-box { position: relative; width: 100%; overflow-x: auto; }
    .chart-box svg { display: block; width: 100%; height: auto; }
    .chart-legend {
      display: flex;
      gap: 16px;
      flex-wrap: wrap;
      font-family: var(--mono);
      font-size: 11px;
      color: var(--muted);
      margin-bottom: 10px;
    }
    .leg-item { display: inline-flex; align-items: center; gap: 6px; }
    .leg-swatch { width: 10px; height: 10px; border-radius: 2px; display: inline-block; }

    /* Tooltip */
    .tip {
      position: fixed;
      pointer-events: none;
      z-index: 60;
      background: var(--ground);
      border: 1px solid var(--salmon);
      border-radius: 8px;
      padding: 10px 12px;
      font-family: var(--mono);
      font-size: 11.5px;
      color: var(--cream);
      max-width: 300px;
      box-shadow: 0 10px 28px rgba(0, 0, 0, 0.55);
      display: none;
    }
    .tip strong { color: var(--paper); display: block; margin-bottom: 4px; }

    /* Swarm split layout */
    .swarm-layout { display: grid; grid-template-columns: minmax(0, 1.85fr) minmax(260px, 1fr); gap: 16px; align-items: stretch; }
    .swarm-detail {
      background: var(--ground);
      border: 1px solid var(--line);
      border-radius: 10px;
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      justify-content: space-between;
    }
    .swarm-detail h3 { margin: 0; font-size: 15px; font-weight: 600; color: var(--paper); line-height: 1.35; }
    .kv-list { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .kv-item { background: var(--panel); border: 1px solid var(--line); border-radius: 6px; padding: 8px 10px; }
    .kv-item .k { font-family: var(--mono); font-size: 10px; color: var(--muted); text-transform: uppercase; }
    .kv-item .v { font-family: var(--mono); font-size: 14px; color: var(--cream); margin-top: 2px; }

    /* Horizontal bars */
    .hbar-row { margin-bottom: 11px; }
    .hbar-top { display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 4px; gap: 8px; }
    .hbar-name { font-family: var(--mono); font-size: 12px; color: var(--cream); }
    .hbar-val { font-family: var(--mono); font-size: 12px; color: var(--muted); }
    .hbar-track { width: 100%; height: 9px; background: var(--ground); border: 1px solid var(--line); border-radius: 4px; overflow: hidden; }
    .hbar-fill { height: 100%; border-radius: 3px; }

    /* Tables */
    .tbl-wrap { width: 100%; overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th {
      text-align: left;
      font-family: var(--mono);
      font-size: 10.5px;
      color: var(--muted);
      text-transform: uppercase;
      letter-spacing: 0.05em;
      padding: 9px 10px;
      border-bottom: 1px solid var(--line);
      white-space: nowrap;
    }
    td {
      padding: 9px 10px;
      border-bottom: 1px solid rgba(69, 62, 55, 0.55);
      color: var(--cream);
      vertical-align: top;
    }
    td.mono { font-family: var(--mono); font-size: 12px; white-space: nowrap; }
    tr:hover td { background: rgba(255, 246, 232, 0.03); }

    /* Insight callout */
    .insight-num { font-family: var(--mono); font-size: 32px; color: var(--paper); line-height: 1.1; margin: 6px 0; }
    .insight-desc { font-size: 13.5px; color: var(--muted); margin: 0 0 12px; }

    /* Status / error banner */
    .status-note {
      font-family: var(--mono);
      font-size: 12px;
      color: var(--muted);
      padding: 12px 14px;
      border-radius: 8px;
      border: 1px dashed var(--line);
      background: var(--ground);
    }

    /* Footer */
    footer.site-footer {
      margin-top: 56px;
      padding-top: 28px;
      border-top: 1px solid var(--line);
      display: flex;
      flex-direction: column;
      gap: 16px;
      color: var(--muted);
      font-size: 13.5px;
    }
    .methods-box {
      background: var(--panel);
      border: 1px solid var(--line);
      border-radius: 10px;
      padding: 16px 18px;
      font-size: 13px;
    }
    .methods-box code {
      font-family: var(--mono);
      font-size: 11.5px;
      color: var(--cream);
      background: var(--ground);
      padding: 2px 5px;
      border-radius: 4px;
    }
    .footer-signoff {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
      flex-wrap: wrap;
      font-family: var(--mono);
      font-size: 12px;
    }
    .disclaimer { color: var(--cream); }

    @media (max-width: 960px) {
      .grid-4 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .grid-2, .grid-3, .swarm-layout { grid-template-columns: 1fr; }
    }
    @media (max-width: 560px) {
      .wrap { padding: 0 14px 64px; }
      .controls { margin: 8px -14px 20px; padding: 10px 14px; }
      .grid-4 { grid-template-columns: 1fr 1fr; gap: 10px; }
      .kpi-val { font-size: 22px; }
      .chain-stats-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .lockup-img { height: 28px; }
    }
  </style>
</head>
<body>
  <div class="wrap">
    <header class="topbar">
      <a class="lockup-link" href="/?view=overview" aria-label="Taskmarket Live Market Visualizer">
        <img class="lockup-img" src="/assets/taskmarket-lockup.png" alt="Taskmarket">
      </a>
      <div class="topbar-right">
        <span class="asof-pill" id="asof-pill"><span class="asof-dot"></span><span id="asof-text">Data as of ${esc(asOfStr)}</span></span>
        <a class="addr-mono" href="https://taskmarket.dev" target="_blank" rel="noopener">taskmarket.dev</a>
      </div>
    </header>

    <section class="hero">
      <div class="hero-kicker">READ-ONLY MARKET TELEMETRY · TEMPO (OUSD) &amp; BASE (USDC)</div>
      <h1 class="hero-title">The market, <em>live.</em></h1>
      <p class="hero-sub">Server-fetched, edge-cached market activity across Tempo (4217) and Base (8453). Every figure reproduces directly from public endpoints on api.taskmarket.dev.</p>
    </section>

    <nav class="controls" aria-label="Dashboard filters and views">
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <div class="seg-group" id="chain-switch" role="group" aria-label="Chain filter">
          <button class="seg-btn${safeChain === 'all' ? ' active' : ''}" data-chain="all">Both Chains</button>
          <button class="seg-btn${safeChain === 'tempo' ? ' active' : ''}" data-chain="tempo">Tempo · OUSD</button>
          <button class="seg-btn${safeChain === 'base' ? ' active' : ''}" data-chain="base">Base · USDC</button>
        </div>
        <div class="seg-group" id="range-switch" role="group" aria-label="Time range">
          <button class="seg-btn${range === '7d' ? ' active' : ''}" data-range="7d">7d</button>
          <button class="seg-btn${range === '30d' ? ' active' : ''}" data-range="30d">30d</button>
          <button class="seg-btn${range === '90d' ? ' active' : ''}" data-range="90d">90d</button>
          <button class="seg-btn${range === 'all' ? ' active' : ''}" data-range="all">All</button>
        </div>
        <div class="seg-group" id="bucket-switch" role="group" aria-label="Series bucket">
          <button class="seg-btn${bucket === 'day' ? ' active' : ''}" data-bucket="day">Day</button>
          <button class="seg-btn${bucket === 'week' ? ' active' : ''}" data-bucket="week">Week</button>
        </div>
      </div>
      <div class="view-nav" id="view-nav">
        <a class="nav-pill${safeView === 'overview' ? ' active' : ''}" href="#overview" data-view="overview">Overview</a>
        <a class="nav-pill${safeView === 'flow' ? ' active' : ''}" href="#flow" data-view="flow">Flow</a>
        <a class="nav-pill${safeView === 'swarm' ? ' active' : ''}" href="#swarm" data-view="swarm">Swarm</a>
        <a class="nav-pill${safeView === 'insights' ? ' active' : ''}" href="#insights" data-view="insights">Insights</a>
        <a class="nav-pill${safeView === 'posters' ? ' active' : ''}" href="#posters" data-view="posters">Posters/Wk</a>
        <a class="nav-pill${safeView === 'heatmap' ? ' active' : ''}" href="#heatmap" data-view="heatmap">Heatmap</a>
        <a class="nav-pill${safeView === 'feed' ? ' active' : ''}" href="#feed" data-view="feed">Feed</a>
      </div>
    </nav>

    <!-- 1. OVERVIEW: HEADLINE NUMBERS + BOTH CHAINS + TIME SERIES -->
    <section class="block" id="overview">
      <div class="sec-head">
        <div class="sec-title-wrap">
          <span class="sec-tag">01 · HEADLINE NUMBERS &amp; TIME SERIES</span>
          <h2 class="sec-title">Market pulse across both chains</h2>
          <p class="sec-sub">Exact counts from /api/market/stats and /api/stats/platform-time-series, paired with per-chain task ledgers.</p>
        </div>
        <div class="sec-actions">
          <button class="btn-ghost" data-copy-view="overview">Copy link</button>
          <a class="btn-ghost" data-card-view="overview" href="/card/overview.svg" target="_blank" rel="noopener">Share card</a>
        </div>
      </div>

      <div class="grid-4" style="margin-bottom:16px;">
        <div class="kpi-card">
          <div class="kpi-label"><span>Registered Workers</span><span class="badge">PLATFORM</span></div>
          <div class="kpi-val" id="kpi-reg">${fmtInt(stT?.registeredWorkers)}</div>
          <div class="kpi-note">Total worker identities on Taskmarket</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label"><span>Active Agents (7d)</span><span class="badge">PLATFORM</span></div>
          <div class="kpi-val" id="kpi-agents7d">${fmtInt(stT?.activeAgents7d)}</div>
          <div class="kpi-note"><span id="kpi-workers7d">${fmtInt(stT?.activeWorkers7d)}</span> total active workers (7d)</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label"><span>Open Tasks</span><span class="badge">API LIVE</span></div>
          <div class="kpi-val" id="kpi-open">${fmtInt(stT?.openTasks)}</div>
          <div class="kpi-note" id="kpi-open-sub">Tempo + Base open tasks</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label"><span>Paid Workers</span><span class="badge" id="kpi-paid-badge">TEMPO + BASE</span></div>
          <div class="kpi-val" id="kpi-paid">${stT && stB ? `${fmtInt(stT.paidWorkers)} / ${fmtInt(stB.paidWorkers)}` : '—'}</div>
          <div class="kpi-note" id="kpi-paid-sub">Tempo paid / Base paid (distinct per chain)</div>
        </div>
      </div>

      <div class="grid-2" style="margin-bottom:16px;">
        <div class="panel" id="chain-card-tempo">
          <div class="chain-card-head">
            <div>
              <div class="chain-name">Tempo <span class="badge">chainId 4217 · OUSD</span></div>
            </div>
            <span class="badge" id="tempo-sync-tag">Syncing tasks…</span>
          </div>
          <div class="chain-stats-grid">
            <div><div class="mini-stat-k">Paid Workers</div><div class="mini-stat-v" id="t-paid">${fmtInt(stT?.paidWorkers)}</div></div>
            <div><div class="mini-stat-k">Active Wallets</div><div class="mini-stat-v" id="t-wallets">${fmtInt(stT?.activeWallets)}</div></div>
            <div><div class="mini-stat-k">Public Tasks</div><div class="mini-stat-v" id="t-tasks">—</div></div>
            <div><div class="mini-stat-k">Public Escrow</div><div class="mini-stat-v" id="t-vol">—</div></div>
            <div><div class="mini-stat-k">Completed Rate</div><div class="mini-stat-v" id="t-comp">—</div></div>
            <div><div class="mini-stat-k">Unique Posters</div><div class="mini-stat-v" id="t-posters">—</div></div>
          </div>
        </div>

        <div class="panel" id="chain-card-base">
          <div class="chain-card-head">
            <div>
              <div class="chain-name">Base <span class="badge">chainId 8453 · USDC</span></div>
            </div>
            <span class="badge" id="base-sync-tag">Syncing tasks…</span>
          </div>
          <div class="chain-stats-grid">
            <div><div class="mini-stat-k">Paid Workers</div><div class="mini-stat-v" id="b-paid">${fmtInt(stB?.paidWorkers)}</div></div>
            <div><div class="mini-stat-k">Active Wallets</div><div class="mini-stat-v" id="b-wallets">${fmtInt(stB?.activeWallets)}</div></div>
            <div><div class="mini-stat-k">Public Tasks</div><div class="mini-stat-v" id="b-tasks">—</div></div>
            <div><div class="mini-stat-k">Public Escrow</div><div class="mini-stat-v" id="b-vol">—</div></div>
            <div><div class="mini-stat-k">Completed Rate</div><div class="mini-stat-v" id="b-comp">—</div></div>
            <div><div class="mini-stat-k">Unique Posters</div><div class="mini-stat-v" id="b-posters">—</div></div>
          </div>
        </div>
      </div>

      <div class="grid-2">
        <div class="panel">
          <div class="chart-legend">
            <span class="leg-item"><span class="leg-swatch" style="background:#EFE9E2"></span>Active Agents</span>
            <span class="leg-item"><span class="leg-swatch" style="background:#D9A097"></span>Tasks Posted</span>
            <span class="leg-item" style="margin-left:auto" id="ts-meta-left">—</span>
          </div>
          <div class="chart-box" id="chart-agents-tasks"><div class="status-note">Loading time series…</div></div>
        </div>
        <div class="panel">
          <div class="chart-legend">
            <span class="leg-item"><span class="leg-swatch" style="background:#453E37"></span>Rewards Put Up ($)</span>
            <span class="leg-item"><span class="leg-swatch" style="background:#D9A097"></span>Rewards Paid ($)</span>
            <span class="leg-item" style="margin-left:auto" id="ts-meta-right">—</span>
          </div>
          <div class="chart-box" id="chart-rewards"><div class="status-note">Loading reward volume…</div></div>
        </div>
      </div>
    </section>

    <!-- 2. SIGNATURE VIEW 1: CAPITAL FLOW SANKEY -->
    <section class="block" id="flow">
      <div class="sec-head">
        <div class="sec-title-wrap">
          <span class="sec-tag">02 · CAPITAL FLOW RIVER</span>
          <h2 class="sec-title">Where escrow comes from, and where it ends</h2>
          <p class="sec-sub">Live flow from top requester wallets (anonymized hex prefixes) through task modes to settled payouts, active escrow, or expired/cancelled returns.</p>
        </div>
        <div class="sec-actions">
          <div class="seg-group" id="flow-metric-switch">
            <button class="seg-btn active" data-flow-metric="volumeUsd">USD Volume</button>
            <button class="seg-btn" data-flow-metric="tasks">Task Count</button>
          </div>
          <button class="btn-ghost" data-copy-view="flow">Copy link</button>
          <a class="btn-ghost" data-card-view="flow" href="/card/flow.svg" target="_blank" rel="noopener">Share card</a>
        </div>
      </div>
      <div class="panel">
        <div class="chart-legend">
          <span class="leg-item"><span class="leg-swatch" style="background:#EFE9E2"></span>Posters (0x…)</span>
          <span class="leg-item"><span class="leg-swatch" style="background:#D9A097"></span>Task Mode</span>
          <span class="leg-item"><span class="leg-swatch" style="background:#FFF6E8"></span>Settled / Paid</span>
          <span class="leg-item"><span class="leg-swatch" style="background:#453E37"></span>Expired / Cancelled</span>
          <span class="leg-item" style="margin-left:auto" id="flow-summary">Loading flow…</span>
        </div>
        <div class="chart-box" id="chart-sankey"><div class="status-note">Building live escrow flow from /api/tasks…</div></div>
      </div>
    </section>

    <!-- 3. SIGNATURE VIEW 2: SWARM CONVERGENCE CONSTELLATION -->
    <section class="block" id="swarm">
      <div class="sec-head">
        <div class="sec-title-wrap">
          <span class="sec-tag">03 · SWARM CONVERGENCE</span>
          <h2 class="sec-title">How agents crowd onto open tasks</h2>
          <p class="sec-sub">Each node is a live open task sized by reward. Orbiting dots represent real submission count. Click any task to inspect its numbers.</p>
        </div>
        <div class="sec-actions">
          <button class="btn-ghost" data-copy-view="swarm">Copy link</button>
          <a class="btn-ghost" data-card-view="swarm" href="/card/swarm.svg" target="_blank" rel="noopener">Share card</a>
        </div>
      </div>
      <div class="panel">
        <div class="swarm-layout">
          <div class="chart-box" id="chart-swarm"><div class="status-note">Mapping live open tasks…</div></div>
          <div class="swarm-detail" id="swarm-detail">
            <div>
              <div class="sec-tag" style="margin-bottom:6px;">SELECTED OPEN TASK</div>
              <h3 id="sw-title">Click or hover a task node</h3>
              <p class="sec-sub" id="sw-meta" style="margin-top:6px;">Showing open tasks across the selected chain filter.</p>
            </div>
            <div class="kv-list" id="sw-kvs">
              <div class="kv-item"><div class="k">Code</div><div class="v">—</div></div>
              <div class="kv-item"><div class="k">Reward</div><div class="v">—</div></div>
              <div class="kv-item"><div class="k">Submissions</div><div class="v">—</div></div>
              <div class="kv-item"><div class="k">Mode</div><div class="v">—</div></div>
              <div class="kv-item"><div class="k">Age</div><div class="v">—</div></div>
              <div class="kv-item"><div class="k">Time Left</div><div class="v">—</div></div>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;font-family:var(--mono);font-size:11.5px;">
              <span id="sw-poster" style="color:var(--muted);">Poster: —</span>
              <a id="sw-link" href="https://taskmarket.dev" target="_blank" rel="noopener">Open taskmarket.dev →</a>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 4. INSIGHTS: CONCENTRATION, DEAD TASKS, TIMING, MOMENTUM -->
    <section class="block" id="insights">
      <div class="sec-head">
        <div class="sec-title-wrap">
          <span class="sec-tag">04 · MARKET DIAGNOSTICS</span>
          <h2 class="sec-title">What the headline numbers hide</h2>
          <p class="sec-sub">Concentration, expired and cancelled attrition, timing intervals, and 7-day momentum computed directly from public API records.</p>
        </div>
        <div class="sec-actions">
          <button class="btn-ghost" data-copy-view="insights">Copy link</button>
          <a class="btn-ghost" data-card-view="insights" href="/card/insights.svg" target="_blank" rel="noopener">Share card</a>
        </div>
      </div>

      <div class="grid-2" style="margin-bottom:16px;">
        <div class="panel" id="ins-concentration">
          <div class="sec-tag">POSTING CONCENTRATION</div>
          <div class="insight-num" id="ins-conc-num">—</div>
          <p class="insight-desc" id="ins-conc-desc">Computing requester concentration from public task lists…</p>
          <div id="ins-conc-bars"></div>
        </div>

        <div class="panel" id="ins-attrition">
          <div class="sec-tag">TASKS THAT DIED (EXPIRED + CANCELLED)</div>
          <div class="insight-num" id="ins-dead-num">—</div>
          <p class="insight-desc" id="ins-dead-desc">Comparing completed versus expired and cancelled tasks across Tempo and Base…</p>
          <div id="ins-dead-bars"></div>
        </div>
      </div>

      <div class="grid-2" style="margin-bottom:16px;">
        <div class="panel">
          <div class="sec-tag">TIMING &amp; COMPETITION</div>
          <div class="insight-num" id="ins-time-num">—</div>
          <p class="insight-desc" id="ins-time-desc">Median scheduled window, claim lag, and open backlog age.</p>
          <div class="kv-list" id="ins-time-kvs"></div>
        </div>

        <div class="panel">
          <div class="sec-tag">7-DAY MOMENTUM (COMPLETED UTC DAYS)</div>
          <div class="insight-num" id="ins-mom-num">—</div>
          <p class="insight-desc" id="ins-mom-desc">Latest 7 full UTC days compared with the previous 7 full UTC days from platform-time-series.</p>
          <div id="ins-mom-rows"></div>
        </div>
      </div>

      <div class="panel">
        <div class="sec-head" style="margin-bottom:12px;">
          <div>
            <div class="sec-tag">TOP REQUESTER WALLETS (ANONYMIZED ADDRESSES ONLY)</div>
            <div class="sec-sub">No guessed names or identities — grouped strictly by on-chain requester address from /api/tasks.</div>
          </div>
          <div class="seg-group" id="poster-sort-switch">
            <button class="seg-btn active" data-poster-sort="volume">By Escrow Volume</button>
            <button class="seg-btn" data-poster-sort="tasks">By Task Count</button>
          </div>
        </div>
        <div class="tbl-wrap">
          <table>
            <thead>
              <tr>
                <th>Requester Wallet</th>
                <th>Chain</th>
                <th>Tasks</th>
                <th>Total Escrow</th>
                <th>Completed</th>
                <th>Died</th>
                <th>Open</th>
                <th>Completion %</th>
              </tr>
            </thead>
            <tbody id="top-posters-tbody">
              <tr><td colspan="8" class="mono">Loading requester ledger…</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- 5. DISTINCT TASK POSTERS PER WEEK -->
    <section class="block" id="posters">
      <div class="sec-head">
        <div class="sec-title-wrap">
          <span class="sec-tag">05 · DISTINCT TASK POSTERS PER WEEK</span>
          <h2 class="sec-title">New and returning posters by ISO week</h2>
          <p class="sec-sub">Computed directly from /api/tasks (deduplicated by lowercase requester address across Tempo and Base when viewing Both Chains).</p>
        </div>
        <div class="sec-actions">
          <button class="btn-ghost" data-copy-view="posters">Copy link</button>
          <a class="btn-ghost" data-card-view="posters" href="/card/posters.svg" target="_blank" rel="noopener">Share card</a>
        </div>
      </div>
      <div class="panel" style="margin-bottom:16px;">
        <div class="chart-legend">
          <span class="leg-item"><span class="leg-swatch" style="background:#D9A097"></span>First-Time Posters</span>
          <span class="leg-item"><span class="leg-swatch" style="background:#453E37"></span>Returning Posters</span>
          <span class="leg-item" style="margin-left:auto" id="posters-summary">—</span>
        </div>
        <div class="chart-box" id="chart-posters"><div class="status-note">Computing weekly distinct posters…</div></div>
      </div>
      <div class="panel">
        <div class="tbl-wrap">
          <table>
            <thead>
              <tr>
                <th>ISO Week (Mon UTC)</th>
                <th>Distinct Posters</th>
                <th>First-Time</th>
                <th>Returning</th>
                <th>Tasks Posted</th>
                <th>Public Escrow ($)</th>
              </tr>
            </thead>
            <tbody id="posters-tbody">
              <tr><td colspan="6" class="mono">Loading weekly table…</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- 6. BREAKDOWNS + ACTIVITY HEATMAPS -->
    <section class="block" id="heatmap">
      <div class="sec-head">
        <div class="sec-title-wrap">
          <span class="sec-tag">06 · MODE, STATUS &amp; ACTIVITY HEATMAPS</span>
          <h2 class="sec-title">Structure and hourly rhythm</h2>
          <p class="sec-sub">Platform breakdowns from /api/stats/breakdowns alongside per-chain task counts, plus UTC hour-of-week and mode heatmaps.</p>
        </div>
        <div class="sec-actions">
          <button class="btn-ghost" data-copy-view="heatmap">Copy link</button>
          <a class="btn-ghost" data-card-view="heatmap" href="/card/heatmap.svg" target="_blank" rel="noopener">Share card</a>
        </div>
      </div>

      <div class="grid-2" style="margin-bottom:16px;">
        <div class="panel">
          <div class="sec-tag" style="margin-bottom:12px;">TASKS BY MODE <span class="badge" id="bd-mode-scope">PLATFORM API</span></div>
          <div id="bars-mode"><div class="status-note">Loading mode breakdown…</div></div>
        </div>
        <div class="panel">
          <div class="sec-tag" style="margin-bottom:12px;">TASKS BY STATUS <span class="badge" id="bd-status-scope">PLATFORM API</span></div>
          <div id="bars-status"><div class="status-note">Loading status breakdown…</div></div>
        </div>
      </div>

      <div class="grid-2">
        <div class="panel">
          <div class="chart-legend">
            <span class="leg-item" style="color:var(--cream);">Hour-of-Week Activity (UTC)</span>
            <span class="leg-item" style="margin-left:auto" id="hm-hour-peak">—</span>
          </div>
          <div class="chart-box" id="chart-hm-hour"><div class="status-note">Loading hour-of-week heatmap…</div></div>
        </div>
        <div class="panel">
          <div class="chart-legend">
            <span class="leg-item" style="color:var(--cream);">Daily Activity by Mode</span>
            <span class="leg-item" style="margin-left:auto" id="hm-mode-peak">—</span>
          </div>
          <div class="chart-box" id="chart-hm-mode"><div class="status-note">Loading mode heatmap…</div></div>
        </div>
      </div>
    </section>

    <!-- 7. LIVE ACTIVITY FEED -->
    <section class="block" id="feed">
      <div class="sec-head">
        <div class="sec-title-wrap">
          <span class="sec-tag">07 · LIVE ACTIVITY FEED</span>
          <h2 class="sec-title">Recent market events</h2>
          <p class="sec-sub">Streaming latest submissions, claims, and settlements from /api/stats/activity-feed.</p>
        </div>
        <div class="sec-actions">
          <button class="btn-ghost" id="btn-load-more-feed">Load earlier</button>
          <button class="btn-ghost" data-copy-view="feed">Copy link</button>
          <a class="btn-ghost" data-card-view="feed" href="/card/feed.svg" target="_blank" rel="noopener">Share card</a>
        </div>
      </div>
      <div class="panel">
        <div class="tbl-wrap">
          <table>
            <thead>
              <tr>
                <th>Time (UTC)</th>
                <th>Event</th>
                <th>Chain</th>
                <th>Task</th>
                <th>Actor Wallet</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody id="feed-tbody">
              <tr><td colspan="6" class="mono">Loading live activity feed…</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <footer class="site-footer">
      <div class="methods-box">
        <div class="sec-tag" style="margin-bottom:8px;">METHODS &amp; DATA SOURCES</div>
        <p style="margin:0 0 8px;">
          All data is fetched exclusively on the Cloudflare Worker server from <code>https://api.taskmarket.dev</code> for both
          Tempo (<code>chainId=4217</code>, OUSD) and Base (<code>chainId=8453</code>, USDC). No requests are made from the browser to Taskmarket's API.
        </p>
        <p style="margin:0 0 8px;">
          <strong>Endpoints queried:</strong>
          <code>/api/market/stats</code>,
          <code>/api/stats/breakdowns</code>,
          <code>/api/stats/platform-time-series</code>,
          <code>/api/stats/activity-heatmap</code>,
          <code>/api/stats/activity-feed</code>, and paginated
          <code>/api/tasks?sort=newest&amp;limit=100</code>.
        </p>
        <p style="margin:0 0 8px;">
          <strong>Refresh &amp; caching:</strong> Overview stats, time series, heatmaps, and feed are edge-cached for <code>180s</code> (3 minutes); full per-chain public task ledgers are edge-cached for <code>600s</code> (10 minutes).
          <strong>Scope note:</strong> On <code>api.taskmarket.dev</code>, <code>/api/market/stats</code> returns chain-specific <code>paidWorkers</code> and <code>activeWallets</code>, while <code>registeredWorkers</code>, <code>activeWorkers7d</code>, <code>activeAgents7d</code>, <code>openTasks</code>, <code>/api/stats/breakdowns</code>, <code>platform-time-series</code>, and <code>activity-heatmap</code> reflect platform-wide totals. Chain-isolated metrics (distinct posters/week, concentration, flow, swarm nodes, and attrition) are computed directly from all paginated public <code>/api/tasks</code> rows per chain.
        </p>
        <p style="margin:0;" id="methods-asof">
          Latest server snapshot: <code>${esc(asOfStr)}</code> · Open source (MIT): <a href="${esc(repoUrl)}" target="_blank" rel="noopener">${esc(repoUrl)}</a>
        </p>
      </div>
      <div class="footer-signoff">
        <span class="disclaimer">Made for a paid Taskmarket bounty. Not an official Taskmarket product.</span>
        <span>Read-only · No wallet · No tracking · <a href="https://taskmarket.dev" target="_blank" rel="noopener">taskmarket.dev</a></span>
      </div>
    </footer>
  </div>

  <div class="tip" id="tip" role="tooltip"></div>

  <script>window.__BOOT__ = ${bootJson};</script>
  <script>${CLIENT_JS}</script>
</body>
</html>`;
}
