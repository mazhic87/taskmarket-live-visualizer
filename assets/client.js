(function () {
  const BOOT = window.__BOOT__ || {};
  const state = {
    view: BOOT.view || 'overview',
    chain: BOOT.chain || 'all',
    range: BOOT.range || '30d',
    bucket: BOOT.bucket || 'day',
    flowMetric: 'volumeUsd',
    posterSort: 'volume',
    overview: BOOT.initialOverview || null,
    tempo: null,
    base: null,
    feedItems: [],
    feedCursor: null,
    selectedSwarm: null,
  };

  const $ = (id) => document.getElementById(id);
  const tip = $('tip');

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function fmtInt(n) {
    return Number.isFinite(Number(n)) ? Math.round(Number(n)).toLocaleString('en-US') : '—';
  }
  function fmtUsd(n) {
    const v = Number(n || 0);
    if (!Number.isFinite(v)) return '—';
    if (v >= 1000) return '$' + v.toLocaleString('en-US', { maximumFractionDigits: 2 });
    if (v >= 1) return '$' + v.toFixed(2);
    if (v > 0) return '$' + v.toFixed(3);
    return '$0.00';
  }
  function fmtHours(h) {
    if (h == null || !Number.isFinite(Number(h))) return '—';
    const v = Number(h);
    if (v < 0) return 'Expired';
    if (v < 1) return Math.round(v * 60) + 'm';
    if (v < 48) return v.toFixed(1) + 'h';
    return (v / 24).toFixed(1) + 'd';
  }
  function shortAddr(a) {
    if (!a) return '—';
    return a.length > 12 ? a.slice(0, 6) + '…' + a.slice(-4) : a;
  }

  function showTip(ev, html) {
    tip.innerHTML = html;
    tip.style.display = 'block';
    const flipLeft = ev.clientX > window.innerWidth * 0.56;
    const x = flipLeft ? Math.max(10, ev.clientX - 314) : Math.min(window.innerWidth - 315, ev.clientX + 14);
    const y = Math.min(window.innerHeight - 165, Math.max(10, ev.clientY + 14));
    tip.style.left = x + 'px';
    tip.style.top = y + 'px';
  }
  function hideTip() { tip.style.display = 'none'; }

  function updateUrlAndCards() {
    const u = new URL(window.location.href);
    u.searchParams.set('view', state.view);
    u.searchParams.set('chain', state.chain);
    u.searchParams.set('range', state.range);
    u.searchParams.set('bucket', state.bucket);
    history.replaceState(null, '', u.pathname + '?' + u.searchParams.toString() + '#' + state.view);
    document.querySelectorAll('[data-card-view]').forEach((a) => {
      const v = a.getAttribute('data-card-view');
      a.href = '/card/' + v + '.svg?chain=' + encodeURIComponent(state.chain) + '&range=' + encodeURIComponent(state.range);
    });
  }

  function activeChains() {
    const out = [];
    if ((state.chain === 'all' || state.chain === 'tempo') && state.tempo) out.push(state.tempo);
    if ((state.chain === 'all' || state.chain === 'base') && state.base) out.push(state.base);
    return out;
  }

  // ---- 1. HEADLINES & TIME SERIES ----
  function renderOverview() {
    const ov = state.overview;
    if (!ov) return;
    const asOf = (ov.fetchedAt || '').slice(0, 16).replace('T', ' ') + ' UTC';
    $('asof-text').textContent = 'Data as of ' + asOf;
    $('methods-asof').innerHTML = 'Latest server snapshot: <code>' + esc(asOf) + '</code> · Open source (MIT): <a href="' + esc(BOOT.repoUrl) + '" target="_blank" rel="noopener">' + esc(BOOT.repoUrl) + '</a>';

    const stT = ov.marketStats?.tempo || {};
    const stB = ov.marketStats?.base || {};
    $('kpi-reg').textContent = fmtInt(stT.registeredWorkers);
    $('kpi-agents7d').textContent = fmtInt(stT.activeAgents7d);
    $('kpi-workers7d').textContent = fmtInt(stT.activeWorkers7d);
    $('kpi-open').textContent = fmtInt(stT.openTasks);

    if (state.chain === 'tempo') {
      $('kpi-paid-badge').textContent = 'TEMPO 4217';
      $('kpi-paid').textContent = fmtInt(stT.paidWorkers);
      $('kpi-paid-sub').textContent = fmtInt(stT.activeWallets) + ' active wallets on Tempo';
    } else if (state.chain === 'base') {
      $('kpi-paid-badge').textContent = 'BASE 8453';
      $('kpi-paid').textContent = fmtInt(stB.paidWorkers);
      $('kpi-paid-sub').textContent = fmtInt(stB.activeWallets) + ' active wallets on Base';
    } else {
      $('kpi-paid-badge').textContent = 'TEMPO / BASE';
      $('kpi-paid').textContent = fmtInt(stT.paidWorkers) + ' / ' + fmtInt(stB.paidWorkers);
      $('kpi-paid-sub').textContent = 'Tempo paid / Base paid (distinct per chain)';
    }

    $('t-paid').textContent = fmtInt(stT.paidWorkers);
    $('t-wallets').textContent = fmtInt(stT.activeWallets);
    $('b-paid').textContent = fmtInt(stB.paidWorkers);
    $('b-wallets').textContent = fmtInt(stB.activeWallets);

    if (state.tempo) {
      $('t-tasks').textContent = fmtInt(state.tempo.totalTasks);
      $('t-vol').textContent = fmtUsd(state.tempo.totalVolumeUsd);
      $('t-comp').textContent = state.tempo.insights.completedRatePct + '%';
      $('t-posters').textContent = fmtInt(state.tempo.posterConcentration.uniquePosters);
      $('tempo-sync-tag').textContent = state.tempo.pagesFetched + ' pages · ' + fmtInt(state.tempo.totalTasks) + ' tasks';
    }
    if (state.base) {
      $('b-tasks').textContent = fmtInt(state.base.totalTasks);
      $('b-vol').textContent = fmtUsd(state.base.totalVolumeUsd);
      $('b-comp').textContent = state.base.insights.completedRatePct + '%';
      $('b-posters').textContent = fmtInt(state.base.posterConcentration.uniquePosters);
      $('base-sync-tag').textContent = state.base.pagesFetched + ' pages · ' + fmtInt(state.base.totalTasks) + ' tasks';
    }

    $('chain-card-tempo').style.opacity = state.chain === 'base' ? '0.45' : '1';
    $('chain-card-base').style.opacity = state.chain === 'tempo' ? '0.45' : '1';

    renderTimeSeries(ov.timeSeries || []);
    renderBreakdowns();
    renderHeatmaps(ov.heatmap || {});
    renderMomentum(ov.momentum);
  }

  function renderTimeSeries(rows) {
    if (!rows.length) {
      $('chart-agents-tasks').innerHTML = '<div class="status-note">No time-series buckets returned for this range.</div>';
      $('chart-rewards').innerHTML = '<div class="status-note">No reward buckets returned for this range.</div>';
      return;
    }
    const W = 560, H = 220, pL = 44, pR = 14, pT = 16, pB = 30;
    const iw = W - pL - pR, ih = H - pT - pB;

    const totalTasks = rows.reduce((s, r) => s + Number(r.tasksCreated || 0), 0);
    const totalPutUp = rows.reduce((s, r) => s + Number(r.rewardVolume || 0) / 1e6, 0);
    const totalPaid = rows.reduce((s, r) => s + Number(r.paidVolume || 0) / 1e6, 0);
    $('ts-meta-left').textContent = fmtInt(totalTasks) + ' tasks · ' + rows.length + ' ' + state.bucket + 's';
    $('ts-meta-right').textContent = fmtUsd(totalPutUp) + ' up · ' + fmtUsd(totalPaid) + ' paid';

    // Chart A: Tasks Posted (bars) + Active Agents (line)
    const maxAgents = Math.max(1, ...rows.map((r) => Number(r.activeAgents || 0)));
    const maxTasks = Math.max(1, ...rows.map((r) => Number(r.tasksCreated || 0)));
    const step = iw / rows.length;
    const bw = Math.max(2, Math.min(18, step * 0.62));

    let barsA = '', pts = [], hitsA = '';
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const cx = pL + i * step + step / 2;
      const th = (Number(r.tasksCreated || 0) / maxTasks) * ih;
      const ay = pT + ih - (Number(r.activeAgents || 0) / maxAgents) * ih;
      barsA += '<rect x="' + (cx - bw / 2).toFixed(1) + '" y="' + (pT + ih - th).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(1, th).toFixed(1) + '" rx="2" fill="#D9A097" fill-opacity="0.72"/>';
      pts.push(cx.toFixed(1) + ',' + ay.toFixed(1));
      hitsA += '<rect class="ts-hit-a" data-idx="' + i + '" x="' + (pL + i * step).toFixed(1) + '" y="' + pT + '" width="' + step.toFixed(1) + '" height="' + ih + '" fill="transparent"/>';
    }
    const yTicksA = [0, 0.5, 1].map((f) => {
      const y = pT + ih - f * ih;
      const val = Math.round(maxAgents * f);
      return '<line x1="' + pL + '" y1="' + y.toFixed(1) + '" x2="' + (W - pR) + '" y2="' + y.toFixed(1) + '" stroke="#453E37" stroke-dasharray="2 3"/>' +
        '<text x="' + (pL - 6) + '" y="' + (y + 3).toFixed(1) + '" text-anchor="end" fill="#B0A79D" font-family="Departure Mono, monospace" font-size="9.5">' + val + '</text>';
    }).join('');
    const xLbls = [0, Math.floor(rows.length / 2), rows.length - 1].filter((v, idx, a) => a.indexOf(v) === idx).map((i) => {
      const cx = pL + i * step + step / 2;
      return '<text x="' + cx.toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle" fill="#B0A79D" font-family="Departure Mono, monospace" font-size="9.5">' + esc(rows[i].bucket.slice(5)) + '</text>';
    }).join('');

    $('chart-agents-tasks').innerHTML =
      '<svg viewBox="0 0 ' + W + ' ' + H + '">' + yTicksA + barsA +
      '<polyline fill="none" stroke="#EFE9E2" stroke-width="2.2" points="' + pts.join(' ') + '"/>' +
      xLbls + hitsA + '</svg>';

    // Chart B: Rewards Put Up vs Rewards Paid ($)
    const maxVol = Math.max(1, ...rows.map((r) => Math.max(Number(r.rewardVolume || 0), Number(r.paidVolume || 0)) / 1e6));
    let barsB = '', hitsB = '';
    const subW = Math.max(2, bw * 0.48);
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const cx = pL + i * step + step / 2;
      const up = Number(r.rewardVolume || 0) / 1e6;
      const pd = Number(r.paidVolume || 0) / 1e6;
      const hUp = (up / maxVol) * ih;
      const hPd = (pd / maxVol) * ih;
      barsB += '<rect x="' + (cx - subW - 0.5).toFixed(1) + '" y="' + (pT + ih - hUp).toFixed(1) + '" width="' + subW.toFixed(1) + '" height="' + Math.max(1, hUp).toFixed(1) + '" rx="1.5" fill="#453E37"/>';
      barsB += '<rect x="' + (cx + 0.5).toFixed(1) + '" y="' + (pT + ih - hPd).toFixed(1) + '" width="' + subW.toFixed(1) + '" height="' + Math.max(1, hPd).toFixed(1) + '" rx="1.5" fill="#D9A097"/>';
      hitsB += '<rect class="ts-hit-b" data-idx="' + i + '" x="' + (pL + i * step).toFixed(1) + '" y="' + pT + '" width="' + step.toFixed(1) + '" height="' + ih + '" fill="transparent"/>';
    }
    const yTicksB = [0, 0.5, 1].map((f) => {
      const y = pT + ih - f * ih;
      const val = '$' + Math.round(maxVol * f);
      return '<line x1="' + pL + '" y1="' + y.toFixed(1) + '" x2="' + (W - pR) + '" y2="' + y.toFixed(1) + '" stroke="#453E37" stroke-dasharray="2 3"/>' +
        '<text x="' + (pL - 6) + '" y="' + (y + 3).toFixed(1) + '" text-anchor="end" fill="#B0A79D" font-family="Departure Mono, monospace" font-size="9.5">' + val + '</text>';
    }).join('');

    $('chart-rewards').innerHTML =
      '<svg viewBox="0 0 ' + W + ' ' + H + '">' + yTicksB + barsB + xLbls + hitsB + '</svg>';

    const bindTsTip = (sel) => {
      document.querySelectorAll(sel).forEach((el) => {
        el.addEventListener('mousemove', (ev) => {
          const r = rows[Number(el.getAttribute('data-idx'))];
          if (!r) return;
          showTip(ev,
            '<strong>' + esc(r.bucket) + '</strong>' +
            'Active agents: ' + fmtInt(r.activeAgents) + '<br>' +
            'New agents: ' + fmtInt(r.newAgents) + '<br>' +
            'Tasks posted: ' + fmtInt(r.tasksCreated) + '<br>' +
            'Rewards put up: ' + fmtUsd(Number(r.rewardVolume || 0) / 1e6) + '<br>' +
            'Rewards paid: ' + fmtUsd(Number(r.paidVolume || 0) / 1e6) + '<br>' +
            'Settlements: ' + fmtInt(r.settlements)
          );
        });
        el.addEventListener('mouseleave', hideTip);
      });
    };
    bindTsTip('.ts-hit-a');
    bindTsTip('.ts-hit-b');
  }

  // ---- 2. SIGNATURE VIEW 1: CAPITAL FLOW SANKEY ----
  function renderSankey() {
    const chains = activeChains();
    if (!chains.length) return;
    const metric = state.flowMetric;

    // Merge flows across active chains
    const p2mMap = new Map();
    const m2oMap = new Map();
    let totalMetric = 0;

    for (const c of chains) {
      const fm = c.flowMatrix;
      const prefix = chains.length > 1 ? (c.chainKey === 'tempo' ? 'T·' : 'B·') : '';
      for (const l of fm.posterToMode) {
        const src = l.source.startsWith('Other') ? (chains.length > 1 ? 'Other posters' : l.source) : (prefix + l.source);
        const k = src + '|||' + l.target;
        const cur = p2mMap.get(k) || { source: src, target: l.target, volumeUsd: 0, tasks: 0 };
        cur.volumeUsd += l.volumeUsd;
        cur.tasks += l.tasks;
        p2mMap.set(k, cur);
      }
      for (const l of fm.modeToOutcome) {
        const k = l.source + '|||' + l.target;
        const cur = m2oMap.get(k) || { source: l.source, target: l.target, volumeUsd: 0, tasks: 0 };
        cur.volumeUsd += l.volumeUsd;
        cur.tasks += l.tasks;
        m2oMap.set(k, cur);
        totalMetric += l[metric];
      }
    }

    // Keep top 5 posters + Other for clean zero-overlap visual hierarchy
    const pTotals = new Map();
    for (const l of p2mMap.values()) {
      pTotals.set(l.source, (pTotals.get(l.source) || 0) + l[metric]);
    }
    const sortedPosters = [...pTotals.entries()]
      .filter(([k]) => !k.startsWith('Other'))
      .sort((a, b) => b[1] - a[1]);
    const keepSet = new Set(sortedPosters.slice(0, 5).map(([k]) => k));
    const p2mClean = new Map();
    for (const l of p2mMap.values()) {
      const src = keepSet.has(l.source) ? l.source : 'Other posters';
      const k = src + '|||' + l.target;
      const cur = p2mClean.get(k) || { source: src, target: l.target, volumeUsd: 0, tasks: 0 };
      cur.volumeUsd += l.volumeUsd;
      cur.tasks += l.tasks;
      p2mClean.set(k, cur);
    }

    const p2m = [...p2mClean.values()].filter((x) => x[metric] > 0);
    const m2o = [...m2oMap.values()].filter((x) => x[metric] > 0);
    if (!p2m.length || totalMetric <= 0) {
      $('chart-sankey').innerHTML = '<div class="status-note">No flow records available.</div>';
      return;
    }

    $('flow-summary').textContent = (metric === 'volumeUsd' ? fmtUsd(totalMetric) + ' total public escrow' : fmtInt(totalMetric) + ' public tasks') +
      ' · ' + (state.chain === 'all' ? 'Tempo + Base' : state.chain.toUpperCase());

    const W = 1080, H = 456, padY = 30, colW = 16, gap = 14;
    const colX = [184, 520, 862];

    function layoutColumn(keys, totalsMap) {
      const nonZero = keys.filter((k) => (totalsMap.get(k) || 0) > 0);
      const sum = nonZero.reduce((s, k) => s + (totalsMap.get(k) || 0), 0);
      const minH = 26;
      const totalGap = gap * Math.max(0, nonZero.length - 1);
      const avail = Math.max(minH * nonZero.length, H - padY * 2 - totalGap);
      const rawHeights = nonZero.map((k) => Math.max(minH, ((totalsMap.get(k) || 0) / sum) * avail));
      const rawSum = rawHeights.reduce((a, b) => a + b, 0);
      const scale = rawSum > avail ? avail / rawSum : 1;
      let y = padY;
      const map = new Map();
      nonZero.forEach((k, idx) => {
        const val = totalsMap.get(k) || 0;
        const h = rawHeights[idx] * scale;
        map.set(k, { key: k, val, y, h, outOff: 0, inOff: 0 });
        y += h + gap;
      });
      return map;
    }

    const col0Tot = new Map();
    const col1Tot = new Map();
    const col2Tot = new Map();
    for (const l of p2m) {
      col0Tot.set(l.source, (col0Tot.get(l.source) || 0) + l[metric]);
      col1Tot.set(l.target, (col1Tot.get(l.target) || 0) + l[metric]);
    }
    for (const l of m2o) {
      col2Tot.set(l.target, (col2Tot.get(l.target) || 0) + l[metric]);
    }

    const c0Keys = [...col0Tot.keys()].sort((a, b) => (a === 'Other posters' ? 1 : b === 'Other posters' ? -1 : col0Tot.get(b) - col0Tot.get(a)));
    const c1Keys = [...col1Tot.keys()].sort((a, b) => col1Tot.get(b) - col1Tot.get(a));
    const c2Keys = ['Settled / Paid', 'Open / Active Escrow', 'Expired / Cancelled'].filter((k) => col2Tot.has(k));

    const n0 = layoutColumn(c0Keys, col0Tot);
    const n1 = layoutColumn(c1Keys, col1Tot);
    const n2 = layoutColumn(c2Keys, col2Tot);

    let ribbons = '';
    const drawLinks = (links, fromMap, toMap, xA, xB, colorFn) => {
      const sorted = [...links].sort((a, b) => b[metric] - a[metric]);
      for (const l of sorted) {
        const A = fromMap.get(l.source);
        const B = toMap.get(l.target);
        if (!A || !B) continue;
        const hA = (l[metric] / A.val) * A.h;
        const hB = (l[metric] / B.val) * B.h;
        const y0 = A.y + A.outOff;
        const y1 = B.y + B.inOff;
        A.outOff += hA;
        B.inOff += hB;
        const mx = (xA + xB) / 2;
        const d = 'M ' + xA + ' ' + y0.toFixed(1) +
          ' C ' + mx + ' ' + y0.toFixed(1) + ', ' + mx + ' ' + y1.toFixed(1) + ', ' + xB + ' ' + y1.toFixed(1) +
          ' L ' + xB + ' ' + (y1 + hB).toFixed(1) +
          ' C ' + mx + ' ' + (y1 + hB).toFixed(1) + ', ' + mx + ' ' + (y0 + hA).toFixed(1) + ', ' + xA + ' ' + (y0 + hA).toFixed(1) + ' Z';
        const col = colorFn(l);
        const sharePct = ((l[metric] / totalMetric) * 100).toFixed(1);
        ribbons += '<path class="sk-rib" d="' + d + '" fill="' + col + '" fill-opacity="0.34" stroke="' + col + '" stroke-opacity="0.55" stroke-width="0.6" ' +
          'data-src="' + esc(l.source) + '" data-dst="' + esc(l.target) + '" data-usd="' + fmtUsd(l.volumeUsd) + '" data-tasks="' + fmtInt(l.tasks) + '" data-pct="' + sharePct + '"/>';
      }
    };

    drawLinks(p2m, n0, n1, colX[0] + colW, colX[1], (l) => l.source === 'Other posters' ? '#453E37' : '#D9A097');
    drawLinks(m2o, n1, n2, colX[1] + colW, colX[2], (l) => {
      if (l.target === 'Settled / Paid') return '#FFF6E8';
      if (l.target === 'Open / Active Escrow') return '#D9A097';
      return '#453E37';
    });

    let nodesSvg = '';
    const renderNodes = (map, x, align, colorFn) => {
      const items = [...map.values()];
      const minSpacing = align === 'center' ? 18 : 34;
      let prevLabelY = padY - 6;
      for (const nd of items) {
        const col = colorFn(nd.key);
        const pct = ((nd.val / totalMetric) * 100).toFixed(1);
        const valText = metric === 'volumeUsd' ? fmtUsd(nd.val) : fmtInt(nd.val);
        nodesSvg += '<rect x="' + x + '" y="' + nd.y.toFixed(1) + '" width="' + colW + '" height="' + nd.h.toFixed(1) + '" rx="4" fill="' + col + '"/>';
        const tx = align === 'left' ? x - 12 : align === 'right' ? x + colW + 12 : x + colW + 10;
        const anchor = align === 'left' ? 'end' : 'start';
        const rawCy = nd.y + nd.h / 2;
        const labelY = Math.min(H - 14, Math.max(prevLabelY + minSpacing, rawCy));
        prevLabelY = labelY;
        if (Math.abs(labelY - rawCy) > 8 && align !== 'center') {
          const lx0 = align === 'left' ? x - 2 : x + colW + 2;
          const lx1 = align === 'left' ? x - 9 : x + colW + 9;
          nodesSvg += '<line x1="' + lx0 + '" y1="' + rawCy.toFixed(1) + '" x2="' + lx1 + '" y2="' + labelY.toFixed(1) + '" stroke="#453E37" stroke-width="1"/>';
        }
        if (align === 'center') {
          nodesSvg += '<text x="' + tx + '" y="' + (labelY + 4).toFixed(1) + '" text-anchor="start" fill="#EFE9E2" font-family="Departure Mono, monospace" font-size="11">' + esc(nd.key) + ' (' + pct + '%)</text>';
        } else {
          nodesSvg += '<text x="' + tx + '" y="' + (labelY - 2).toFixed(1) + '" text-anchor="' + anchor + '" fill="#EFE9E2" font-family="Departure Mono, monospace" font-size="11">' + esc(nd.key) + '</text>';
          nodesSvg += '<text x="' + tx + '" y="' + (labelY + 12).toFixed(1) + '" text-anchor="' + anchor + '" fill="#B0A79D" font-family="Departure Mono, monospace" font-size="10">' + valText + ' · ' + pct + '%</text>';
        }
      }
    };

    renderNodes(n0, colX[0], 'left', (k) => k === 'Other posters' ? '#453E37' : '#EFE9E2');
    renderNodes(n1, colX[1], 'center', () => '#D9A097');
    renderNodes(n2, colX[2], 'right', (k) => k === 'Settled / Paid' ? '#FFF6E8' : k === 'Open / Active Escrow' ? '#D9A097' : '#453E37');

    const headers =
      '<text x="' + colX[0] + '" y="14" text-anchor="end" fill="#B0A79D" font-family="Departure Mono, monospace" font-size="10.5">TOP POSTERS</text>' +
      '<text x="' + colX[1] + '" y="14" text-anchor="start" fill="#B0A79D" font-family="Departure Mono, monospace" font-size="10.5">TASK MODE</text>' +
      '<text x="' + (colX[2] + colW) + '" y="14" text-anchor="start" fill="#B0A79D" font-family="Departure Mono, monospace" font-size="10.5">OUTCOME</text>';

    $('chart-sankey').innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '">' + headers + ribbons + nodesSvg + '</svg>';

    document.querySelectorAll('.sk-rib').forEach((el) => {
      el.addEventListener('mousemove', (ev) => {
        el.setAttribute('fill-opacity', '0.75');
        showTip(ev,
          '<strong>' + esc(el.getAttribute('data-src')) + ' → ' + esc(el.getAttribute('data-dst')) + '</strong>' +
          'Escrow: ' + esc(el.getAttribute('data-usd')) + '<br>' +
          'Tasks: ' + esc(el.getAttribute('data-tasks')) + '<br>' +
          'Share: ' + esc(el.getAttribute('data-pct')) + '%'
        );
      });
      el.addEventListener('mouseleave', () => {
        el.setAttribute('fill-opacity', '0.34');
        hideTip();
      });
    });
  }

  // ---- 3. SIGNATURE VIEW 2: SWARM CONVERGENCE CONSTELLATION ----
  function renderSwarm() {
    const chains = activeChains();
    if (!chains.length) return;
    const nodes = chains.flatMap((c) => c.swarmOpen || []);
    if (!nodes.length) {
      $('chart-swarm').innerHTML = '<div class="status-note">No open public tasks in this filter.</div>';
      return;
    }

    const W = 720, H = 414, pL = 50, pR = 24, pT = 36, pB = 62;
    const iw = W - pL - pR, ih = H - pT - pB;

    const minR = 0.01;
    const maxR = Math.max(50, ...nodes.map((n) => n.rewardUsd || 0.01));
    const maxSubs = Math.max(20, ...nodes.map((n) => n.submissionCount || 0));

    const xScale = (r) => {
      const clamped = Math.max(minR, r || minR);
      const t = (Math.log10(clamped) - Math.log10(minR)) / (Math.log10(maxR) - Math.log10(minR));
      return pL + 18 + Math.max(0, Math.min(1, t)) * (iw - 36);
    };
    const yScale = (s) => {
      const t = Math.log10(Math.max(0, s || 0) + 1) / Math.log10(maxSubs + 1);
      return pT + 18 + (1 - Math.max(0, Math.min(1, t))) * (ih - 36);
    };

    // Quadrant dividers (at $1 reward and 20 submissions); all 4 quadrant labels sit cleanly outside the dot box
    const qX = xScale(1);
    const qY = yScale(20);
    let grid =
      '<text x="' + (pL + 4) + '" y="22" text-anchor="start" fill="#B0A79D" font-family="Departure Mono, monospace" font-size="9.5">MICRO SWARM (&lt;$1, ≥20 SUBS)</text>' +
      '<text x="' + (pL + iw - 4) + '" y="22" text-anchor="end" fill="#D9A097" font-family="Departure Mono, monospace" font-size="9.5">HIGH-REWARD BATTLEGROUND (≥$1, ≥20 SUBS)</text>' +
      '<rect x="' + pL + '" y="' + pT + '" width="' + iw + '" height="' + ih + '" fill="#12100E" stroke="#453E37" rx="8"/>' +
      '<line x1="' + qX.toFixed(1) + '" y1="' + pT + '" x2="' + qX.toFixed(1) + '" y2="' + (pT + ih) + '" stroke="#453E37" stroke-dasharray="4 4"/>' +
      '<line x1="' + pL + '" y1="' + qY.toFixed(1) + '" x2="' + (pL + iw) + '" y2="' + qY.toFixed(1) + '" stroke="#453E37" stroke-dasharray="4 4"/>' +
      '<text x="' + (pL + 4) + '" y="' + (pT + ih + 16) + '" text-anchor="start" fill="#B0A79D" font-family="Departure Mono, monospace" font-size="9.5">QUIET MICRO TASKS (&lt;$1, &lt;20 SUBS)</text>' +
      '<text x="' + (pL + iw - 4) + '" y="' + (pT + ih + 16) + '" text-anchor="end" fill="#D9A097" font-family="Departure Mono, monospace" font-size="9.5">HIGH-REWARD / LOWER CROWDING (≥$1, &lt;20 SUBS)</text>';

    for (const rv of [0.01, 0.1, 1, 5, 20, 50]) {
      if (rv > maxR * 1.05) continue;
      const gx = xScale(rv);
      grid += '<text x="' + gx.toFixed(1) + '" y="' + (H - 22) + '" text-anchor="middle" fill="#B0A79D" font-family="Departure Mono, monospace" font-size="9.5">$' + rv + '</text>';
    }
    for (const sv of [0, 5, 20, 80, maxSubs]) {
      if (sv > maxSubs) continue;
      const gy = yScale(sv);
      grid += '<text x="' + (pL - 8) + '" y="' + (gy + 3).toFixed(1) + '" text-anchor="end" fill="#B0A79D" font-family="Departure Mono, monospace" font-size="9.5">' + sv + '</text>';
    }
    grid += '<text x="' + (pL + iw / 2) + '" y="' + (H - 3) + '" text-anchor="middle" fill="#B0A79D" font-family="Departure Mono, monospace" font-size="9">REWARD (LOG SCALE USD)</text>';
    grid += '<text x="12" y="' + (pT + ih / 2) + '" text-anchor="middle" fill="#B0A79D" font-family="Departure Mono, monospace" font-size="9" transform="rotate(-90 12 ' + (pT + ih / 2) + ')">SUBMISSIONS (LOG)</text>';

    // Find single peak node for subtle brand highlight
    let peakIdx = 0;
    for (let i = 1; i < nodes.length; i++) {
      if ((nodes[i].rewardUsd * (nodes[i].submissionCount + 1)) > (nodes[peakIdx].rewardUsd * (nodes[peakIdx].submissionCount + 1))) peakIdx = i;
    }

    // Gentle deterministic force-relaxation pass to prevent stacked nodes from hiding each other
    const placed = nodes.map((n, idx) => ({
      n, idx,
      cx: xScale(n.rewardUsd) + (((idx * 37) % 11) - 5) * 1.0,
      cy: yScale(n.submissionCount) + (((idx * 53) % 9) - 4) * 1.0,
      rad: Math.max(4.2, Math.min(11.5, 3.6 + Math.log10(Math.max(0.01, n.rewardUsd) * 100 + 1) * 2.5)),
    }));
    for (let iter = 0; iter < 12; iter++) {
      for (let i = 0; i < placed.length; i++) {
        for (let j = i + 1; j < placed.length; j++) {
          const a = placed[i], b = placed[j];
          const dx = b.cx - a.cx, dy = b.cy - a.cy;
          const dist = Math.hypot(dx, dy) || 0.1;
          const minDist = a.rad + b.rad + 4.0;
          if (dist < minDist) {
            const push = (minDist - dist) * 0.42;
            const ux = dx / dist, uy = dy / dist;
            a.cx -= ux * push; a.cy -= uy * push;
            b.cx += ux * push; b.cy += uy * push;
          }
        }
        placed[i].cx = Math.max(pL + 16, Math.min(pL + iw - 16, placed[i].cx));
        placed[i].cy = Math.max(pT + 16, Math.min(pT + ih - 16, placed[i].cy));
      }
    }

    let ptsSvg = '';
    placed.forEach(({ n, idx, cx, cy, rad }) => {
      const isPeak = idx === peakIdx;
      const fill = isPeak ? '#E74079' : (n.chainId === 4217 ? '#D9A097' : '#EFE9E2');

      const dots = Math.min(10, Math.max(0, Math.round(n.submissionCount / 10)));
      let orbit = '';
      if (dots > 0) {
        const orbR = rad + 5.5;
        orbit += '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="' + orbR.toFixed(1) + '" fill="none" stroke="#453E37" stroke-width="0.7" stroke-opacity="0.65"/>';
        for (let d = 0; d < dots; d++) {
          const ang = (d / dots) * Math.PI * 2 + idx * 0.4;
          const dx = cx + orbR * Math.cos(ang);
          const dy = cy + orbR * Math.sin(ang);
          orbit += '<circle cx="' + dx.toFixed(1) + '" cy="' + dy.toFixed(1) + '" r="1.5" fill="#FFF6E8" fill-opacity="0.85"/>';
        }
      }

      ptsSvg += '<g class="sw-node" data-idx="' + idx + '" style="cursor:pointer;">' + orbit +
        '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="' + rad.toFixed(1) + '" fill="' + fill + '" fill-opacity="0.9" stroke="#12100E" stroke-width="1.2"/>' +
        '</g>';
    });

    $('chart-swarm').innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '">' + grid + ptsSvg + '</svg>';

    const selectNode = (n) => {
      if (!n) return;
      state.selectedSwarm = n;
      $('sw-title').textContent = n.title || n.ref;
      $('sw-meta').textContent = (n.chainId === 4217 ? 'Tempo (4217 · OUSD)' : 'Base (8453 · USDC)') + (n.hasTap ? ' · TAP verified required' : ' · Open entry');
      $('sw-kvs').innerHTML =
        '<div class="kv-item"><div class="k">Code</div><div class="v">' + esc(n.ref) + '</div></div>' +
        '<div class="kv-item"><div class="k">Reward</div><div class="v">' + fmtUsd(n.rewardUsd) + ' ' + esc(n.token) + '</div></div>' +
        '<div class="kv-item"><div class="k">Submissions</div><div class="v">' + fmtInt(n.submissionCount) + '</div></div>' +
        '<div class="kv-item"><div class="k">Mode</div><div class="v">' + esc(n.mode) + '</div></div>' +
        '<div class="kv-item"><div class="k">Age</div><div class="v">' + fmtHours(n.ageHours) + '</div></div>' +
        '<div class="kv-item"><div class="k">Time Left</div><div class="v">' + fmtHours(n.hoursLeft) + '</div></div>';
      $('sw-poster').textContent = 'Poster: ' + n.requesterShort;
      $('sw-link').href = 'https://taskmarket.dev/tasks/' + encodeURIComponent(n.id) + '?chain=' + n.chainId;
    };

    selectNode(nodes[peakIdx] || nodes[0]);

    document.querySelectorAll('.sw-node').forEach((el) => {
      const idx = Number(el.getAttribute('data-idx'));
      const n = nodes[idx];
      el.addEventListener('click', () => selectNode(n));
      el.addEventListener('mousemove', (ev) => {
        showTip(ev,
          '<strong>' + esc(n.ref) + ' · ' + fmtUsd(n.rewardUsd) + ' ' + esc(n.token) + '</strong>' +
          esc((n.title || '').slice(0, 72)) + '<br>' +
          'Submissions: ' + fmtInt(n.submissionCount) + ' · Mode: ' + esc(n.mode) + '<br>' +
          'Time left: ' + fmtHours(n.hoursLeft)
        );
      });
      el.addEventListener('mouseleave', hideTip);
    });
  }

  // ---- 4. INSIGHTS: CONCENTRATION, ATTRITION, TIMING, MOMENTUM, TOP POSTERS ----
  function renderInsights() {
    const chains = activeChains();
    if (!chains.length) return;
    const t = state.tempo, b = state.base;

    // Concentration card
    const focus = state.chain === 'base' && b ? b : (state.chain === 'tempo' && t ? t : t || b);
    if (state.chain === 'all' && t && b) {
      $('ins-conc-num').textContent = t.posterConcentration.top5ShareTasksPct + '% vs ' + b.posterConcentration.top5ShareTasksPct + '%';
      $('ins-conc-desc').textContent =
        'Top 5 posters account for ' + t.posterConcentration.top5ShareTasksPct + '% of Tempo tasks (' + t.posterConcentration.uniquePosters + ' unique posters) versus ' +
        b.posterConcentration.top5ShareTasksPct + '% of Base tasks (' + b.posterConcentration.uniquePosters + ' unique posters).';
      $('ins-conc-bars').innerHTML =
        hbar('Tempo · Top 1 poster (tasks)', t.posterConcentration.top1ShareTasksPct, '#D9A097') +
        hbar('Tempo · Top 5 posters (volume)', t.posterConcentration.top5ShareVolumePct, '#EFE9E2') +
        hbar('Base · Top 1 poster (tasks)', b.posterConcentration.top1ShareTasksPct, '#B0A79D') +
        hbar('Base · Top 5 posters (volume)', b.posterConcentration.top5ShareVolumePct, '#453E37');
    } else if (focus) {
      $('ins-conc-num').textContent = focus.posterConcentration.top5ShareTasksPct + '% top-5';
      $('ins-conc-desc').textContent =
        focus.posterConcentration.uniquePosters + ' unique requester wallets posted ' + fmtInt(focus.totalTasks) + ' public tasks (' + focus.posterConcentration.tasksPerPosterAvg + ' tasks/poster average).';
      $('ins-conc-bars').innerHTML =
        hbar('Top 1 poster (tasks)', focus.posterConcentration.top1ShareTasksPct, '#D9A097') +
        hbar('Top 5 posters (tasks)', focus.posterConcentration.top5ShareTasksPct, '#EFE9E2') +
        hbar('Top 1 poster (escrow $)', focus.posterConcentration.top1ShareVolumePct, '#FFF6E8') +
        hbar('Top 5 posters (escrow $)', focus.posterConcentration.top5ShareVolumePct, '#B0A79D');
    }

    // Dead tasks / Attrition card
    const deadTotal = chains.reduce((s, c) => s + c.insights.deadCount, 0);
    const allTotal = chains.reduce((s, c) => s + c.totalTasks, 0);
    const deadVol = chains.reduce((s, c) => s + c.insights.deadVolumeUsd, 0);
    const deadPct = allTotal ? ((deadTotal / allTotal) * 100).toFixed(1) : '0.0';
    $('ins-dead-num').textContent = fmtInt(deadTotal) + ' (' + deadPct + '%)';
    $('ins-dead-desc').textContent =
      fmtUsd(deadVol) + ' in public tasks ended expired or cancelled across the selected view.' +
      (t && b && state.chain === 'all' ? ' Tempo attrition is ' + t.insights.deadRatePct + '% versus ' + b.insights.deadRatePct + '% on Base.' : '');
    let deadBars = '';
    for (const c of chains) {
      deadBars += hbar(c.chainName + ' · Completed (' + fmtInt(c.insights.completedCount) + ')', c.insights.completedRatePct, '#EFE9E2');
      deadBars += hbar(c.chainName + ' · Died: expired + cancelled (' + fmtInt(c.insights.deadCount) + ')', c.insights.deadRatePct, '#D9A097');
    }
    $('ins-dead-bars').innerHTML = deadBars;

    // Timing & Competition card
    const cMain = focus;
    $('ins-time-num').textContent = fmtHours(cMain.insights.medianWindowHours) + ' window';
    $('ins-time-desc').textContent = 'Median task duration from creation to expiry (' + cMain.chainName + '), plus claim latency and open backlog age.';
    $('ins-time-kvs').innerHTML =
      '<div class="kv-item"><div class="k">Median Reward</div><div class="v">' + fmtUsd(cMain.insights.medianRewardUsd) + '</div></div>' +
      '<div class="kv-item"><div class="k">P90 Reward</div><div class="v">' + fmtUsd(cMain.insights.p90RewardUsd) + '</div></div>' +
      '<div class="kv-item"><div class="k">Median Bounty Subs</div><div class="v">' + cMain.insights.medianBountySubmissions + '</div></div>' +
      '<div class="kv-item"><div class="k">Claim Lag (Median)</div><div class="v">' + fmtHours(cMain.insights.medianClaimLagHours) + '</div></div>' +
      '<div class="kv-item"><div class="k">Open Backlog Age</div><div class="v">' + fmtHours(cMain.insights.openBacklogMedianAgeHours) + '</div></div>' +
      '<div class="kv-item"><div class="k">Zero-Sub Open</div><div class="v">' + fmtInt(chains.reduce((s, c) => s + c.insights.zeroSubOpenTasks, 0)) + '</div></div>';

    // Top requesters table (strictly anonymized hex prefixes)
    const rows = [];
    for (const c of chains) {
      const list = state.posterSort === 'tasks' ? c.posterConcentration.topPostersByTasks : c.posterConcentration.topPostersByVolume;
      for (const p of list) rows.push({ ...p, chainName: c.chainName, token: c.tokenSymbol });
    }
    rows.sort((a, b2) => state.posterSort === 'tasks' ? (b2.tasks - a.tasks) : (b2.volumeUsd - a.volumeUsd));
    $('top-posters-tbody').innerHTML = rows.slice(0, 10).map((p) =>
      '<tr>' +
      '<td class="mono">' + esc(p.short) + '</td>' +
      '<td class="mono">' + esc(p.chainName) + '</td>' +
      '<td class="mono">' + fmtInt(p.tasks) + '</td>' +
      '<td class="mono">' + fmtUsd(p.volumeUsd) + ' ' + esc(p.token) + '</td>' +
      '<td class="mono">' + fmtInt(p.completed) + '</td>' +
      '<td class="mono">' + fmtInt(p.dead) + '</td>' +
      '<td class="mono">' + fmtInt(p.open) + '</td>' +
      '<td class="mono">' + p.completionRatePct + '%</td>' +
      '</tr>'
    ).join('');
  }

  function renderMomentum(m) {
    if (!m) {
      $('ins-mom-num').textContent = 'Switch to 30d / Day';
      $('ins-mom-rows').innerHTML = '<div class="status-note">7-day vs prior-7-day momentum requires daily buckets with >= 14 completed days (select 30d or 90d + Day).</div>';
      return;
    }
    const fmtDelta = (p) => {
      if (p == null) return '—';
      const s = (p >= 0 ? '+' : '') + p.toFixed(1) + '%';
      return '<span style="color:' + (p >= 0 ? '#FFF6E8' : '#D9A097') + '">' + s + '</span>';
    };
    $('ins-mom-num').innerHTML = fmtDelta(m.paidVolumeUsd.pct) + ' <span style="font-size:15px;color:#B0A79D">paid vol</span>';
    $('ins-mom-desc').textContent = 'Comparing ' + m.currentWindow + ' against ' + m.previousWindow + ' (platform-wide daily series).';
    const items = [
      ['Avg Daily Active Agents', m.avgDailyActiveAgents.current.toFixed(1), m.avgDailyActiveAgents.previous.toFixed(1), m.avgDailyActiveAgents.pct],
      ['Tasks Posted (7d)', fmtInt(m.tasksCreated.current), fmtInt(m.tasksCreated.previous), m.tasksCreated.pct],
      ['Rewards Put Up (7d)', fmtUsd(m.rewardVolumeUsd.current), fmtUsd(m.rewardVolumeUsd.previous), m.rewardVolumeUsd.pct],
      ['Rewards Paid (7d)', fmtUsd(m.paidVolumeUsd.current), fmtUsd(m.paidVolumeUsd.previous), m.paidVolumeUsd.pct],
      ['Settlements (7d)', fmtInt(m.settlements.current), fmtInt(m.settlements.previous), m.settlements.pct],
    ];
    $('ins-mom-rows').innerHTML = '<div class="tbl-wrap"><table><thead><tr><th>Metric</th><th>Last 7d</th><th>Prior 7d</th><th>Change</th></tr></thead><tbody>' +
      items.map(([k, c, p, pct]) => '<tr><td>' + k + '</td><td class="mono">' + c + '</td><td class="mono">' + p + '</td><td class="mono">' + fmtDelta(pct) + '</td></tr>').join('') +
      '</tbody></table></div>';
  }

  function hbar(label, pct, color) {
    const w = Math.max(0, Math.min(100, Number(pct || 0)));
    return '<div class="hbar-row">' +
      '<div class="hbar-top"><span class="hbar-name">' + esc(label) + '</span><span class="hbar-val">' + w.toFixed(1) + '%</span></div>' +
      '<div class="hbar-track"><div class="hbar-fill" style="width:' + w.toFixed(1) + '%;background:' + color + '"></div></div>' +
      '</div>';
  }

  // ---- 5. DISTINCT TASK POSTERS PER WEEK ----
  function renderWeeklyPosters() {
    const chains = activeChains();
    if (!chains.length) return;

    // Exact cross-chain deduplication by lowercase requester address per ISO week!
    const wkMap = new Map();
    for (const c of chains) {
      for (const row of (c.postersPerWeek || [])) {
        let agg = wkMap.get(row.week);
        if (!agg) {
          agg = { week: row.week, set: new Set(), tasks: 0, volumeUsd: 0 };
          wkMap.set(row.week, agg);
        }
        for (const a of (row.addrs || [])) agg.set.add(a);
        agg.tasks += row.tasks;
        agg.volumeUsd += row.volumeUsd;
      }
    }

    const weeksSorted = [...wkMap.values()].sort((a, b) => a.week.localeCompare(b.week));
    const seenEver = new Set();
    const series = weeksSorted.map((w) => {
      let newCount = 0;
      for (const a of w.set) {
        if (!seenEver.has(a)) {
          seenEver.add(a);
          newCount++;
        }
      }
      return {
        week: w.week,
        distinctPosters: w.set.size,
        newPosters: newCount,
        returningPosters: w.set.size - newCount,
        tasks: w.tasks,
        volumeUsd: Math.round(w.volumeUsd * 100) / 100,
      };
    });

    if (!series.length) return;
    const peak = series.reduce((m, x) => x.distinctPosters > m.distinctPosters ? x : m, series[0]);
    $('posters-summary').textContent = fmtInt(seenEver.size) + ' distinct posters all-time · peak ' + peak.distinctPosters + ' (week of ' + peak.week + ')';

    const W = 1080, H = 240, pL = 44, pR = 16, pT = 18, pB = 34;
    const iw = W - pL - pR, ih = H - pT - pB;
    const maxP = Math.max(1, ...series.map((s) => s.distinctPosters));
    const step = iw / series.length;
    const bw = Math.max(8, Math.min(34, step * 0.64));

    let grid = [0, 0.5, 1].map((f) => {
      const y = pT + ih - f * ih;
      return '<line x1="' + pL + '" y1="' + y.toFixed(1) + '" x2="' + (W - pR) + '" y2="' + y.toFixed(1) + '" stroke="#453E37" stroke-dasharray="2 3"/>' +
        '<text x="' + (pL - 8) + '" y="' + (y + 3).toFixed(1) + '" text-anchor="end" fill="#B0A79D" font-family="Departure Mono, monospace" font-size="10">' + Math.round(maxP * f) + '</text>';
    }).join('');

    let bars = '', labels = '', hits = '';
    const labelEvery = Math.max(1, Math.ceil(series.length / 10));
    series.forEach((s, i) => {
      const cx = pL + i * step + step / 2;
      const hRet = (s.returningPosters / maxP) * ih;
      const hNew = (s.newPosters / maxP) * ih;
      const yRet = pT + ih - hRet;
      const yNew = yRet - hNew;
      if (s.returningPosters > 0) {
        bars += '<rect x="' + (cx - bw / 2).toFixed(1) + '" y="' + yRet.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + hRet.toFixed(1) + '" rx="2" fill="#453E37"/>';
      }
      if (s.newPosters > 0) {
        bars += '<rect x="' + (cx - bw / 2).toFixed(1) + '" y="' + yNew.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + hNew.toFixed(1) + '" rx="2" fill="' + (i === series.length - 1 ? '#FFF6E8' : '#D9A097') + '"/>';
      }
      if (i % labelEvery === 0 || i === series.length - 1) {
        labels += '<text x="' + cx.toFixed(1) + '" y="' + (H - 10) + '" text-anchor="middle" fill="#B0A79D" font-family="Departure Mono, monospace" font-size="9.5">' + esc(s.week.slice(5)) + '</text>';
      }
      hits += '<rect class="wk-hit" data-idx="' + i + '" x="' + (pL + i * step).toFixed(1) + '" y="' + pT + '" width="' + step.toFixed(1) + '" height="' + ih + '" fill="transparent"/>';
    });

    $('chart-posters').innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '">' + grid + bars + labels + hits + '</svg>';
    document.querySelectorAll('.wk-hit').forEach((el) => {
      el.addEventListener('mousemove', (ev) => {
        const s = series[Number(el.getAttribute('data-idx'))];
        showTip(ev,
          '<strong>Week of ' + esc(s.week) + '</strong>' +
          'Distinct posters: ' + fmtInt(s.distinctPosters) + '<br>' +
          'First-time: ' + fmtInt(s.newPosters) + ' · Returning: ' + fmtInt(s.returningPosters) + '<br>' +
          'Tasks posted: ' + fmtInt(s.tasks) + '<br>' +
          'Public escrow: ' + fmtUsd(s.volumeUsd)
        );
      });
      el.addEventListener('mouseleave', hideTip);
    });

    $('posters-tbody').innerHTML = [...series].reverse().slice(0, 14).map((s) =>
      '<tr>' +
      '<td class="mono">' + esc(s.week) + '</td>' +
      '<td class="mono">' + fmtInt(s.distinctPosters) + '</td>' +
      '<td class="mono">' + fmtInt(s.newPosters) + '</td>' +
      '<td class="mono">' + fmtInt(s.returningPosters) + '</td>' +
      '<td class="mono">' + fmtInt(s.tasks) + '</td>' +
      '<td class="mono">' + fmtUsd(s.volumeUsd) + '</td>' +
      '</tr>'
    ).join('');
  }

  // ---- 6. BREAKDOWNS & HEATMAPS ----
  function renderBreakdowns() {
    const ov = state.overview;
    if (!ov) return;
    const chains = activeChains();

    let modeRows = [], statusRows = [], scopeTxt = 'PLATFORM API';
    if (state.chain !== 'all' && chains.length === 1) {
      const c = chains[0];
      scopeTxt = c.chainName.toUpperCase() + ' PUBLIC TASKS';
      modeRows = Object.entries(c.modeCounts).map(([k, v]) => ({ key: k, count: v, extra: fmtUsd(c.modeVolumeUsd[k] || 0) }));
      statusRows = Object.entries(c.statusCounts).map(([k, v]) => ({ key: k, count: v, extra: fmtUsd(c.statusVolumeUsd[k] || 0) }));
    } else {
      const bd = ov.breakdowns?.tempo || {};
      modeRows = (bd.mode || []).map((x) => ({ key: x.mode, count: x.count, extra: '' }));
      statusRows = (bd.status || []).map((x) => ({ key: x.status, count: x.count, extra: '' }));
    }
    $('bd-mode-scope').textContent = scopeTxt;
    $('bd-status-scope').textContent = scopeTxt;

    const renderList = (rows, elId, colorMap) => {
      rows.sort((a, b) => b.count - a.count);
      const sum = Math.max(1, rows.reduce((s, r) => s + r.count, 0));
      $(elId).innerHTML = rows.map((r, idx) => {
        const pct = (r.count / sum) * 100;
        const col = colorMap[r.key] || (idx === 0 ? '#D9A097' : '#EFE9E2');
        return '<div class="hbar-row">' +
          '<div class="hbar-top"><span class="hbar-name">' + esc(r.key) + '</span><span class="hbar-val">' + fmtInt(r.count) + ' (' + pct.toFixed(1) + '%)' + (r.extra ? ' · ' + esc(r.extra) : '') + '</span></div>' +
          '<div class="hbar-track"><div class="hbar-fill" style="width:' + Math.max(1, pct).toFixed(1) + '%;background:' + col + '"></div></div>' +
          '</div>';
      }).join('');
    };

    renderList(modeRows, 'bars-mode', { bounty: '#D9A097', claim: '#EFE9E2', pitch: '#B0A79D', benchmark: '#FFF6E8', auction: '#453E37' });
    renderList(statusRows, 'bars-status', { completed: '#EFE9E2', open: '#D9A097', pending_approval: '#FFF6E8', claimed: '#B0A79D', cancelled: '#453E37', expired: '#3A1420' });
  }

  function heatColor(ratio) {
    if (ratio <= 0) return '#12100E';
    if (ratio < 0.2) return '#221E1A';
    if (ratio < 0.42) return '#453E37';
    if (ratio < 0.65) return '#3A1420';
    if (ratio < 0.86) return '#D9A097';
    return '#FFF6E8';
  }

  function renderHeatmaps(hm) {
    // 1. Hour of Week (7 x 24 UTC)
    const hw = hm.hourOfWeek;
    if (hw && Array.isArray(hw.cells)) {
      const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const map = new Map();
      let maxC = 1, peak = null;
      for (const c of hw.cells) {
        const k = c.row + ':' + c.col;
        map.set(k, c.count);
        if (c.count > maxC) { maxC = c.count; peak = c; }
      }
      $('hm-hour-peak').textContent = peak ? ('Peak: ' + days[Number(peak.row)] + ' ' + String(peak.col).padStart(2, '0') + ':00 UTC (' + fmtInt(peak.count) + ')') : '—';

      const W = 560, H = 200, pL = 38, pT = 22, cw = 20, ch = 21, gap = 2;
      let svg = '';
      for (let h = 0; h < 24; h += 3) {
        svg += '<text x="' + (pL + h * (cw + gap) + cw / 2) + '" y="14" text-anchor="middle" fill="#B0A79D" font-family="Departure Mono, monospace" font-size="9">' + String(h).padStart(2, '0') + '</text>';
      }
      for (let r = 0; r < 7; r++) {
        svg += '<text x="' + (pL - 6) + '" y="' + (pT + r * (ch + gap) + 14) + '" text-anchor="end" fill="#B0A79D" font-family="Departure Mono, monospace" font-size="9.5">' + days[r] + '</text>';
        for (let c = 0; c < 24; c++) {
          const val = map.get(r + ':' + c) || 0;
          const x = pL + c * (cw + gap);
          const y = pT + r * (ch + gap);
          svg += '<rect class="hm-cell" data-lbl="' + days[r] + ' ' + String(c).padStart(2, '0') + ':00 UTC" data-val="' + fmtInt(val) + ' events" x="' + x + '" y="' + y + '" width="' + cw + '" height="' + ch + '" rx="3" fill="' + heatColor(val / maxC) + '" stroke="#453E37" stroke-width="0.5"/>';
        }
      }
      $('chart-hm-hour').innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '">' + svg + '</svg>';
    }

    // 2. Mode over time matrix
    const md = hm.mode;
    if (md && Array.isArray(md.rowKeys) && Array.isArray(md.colKeys)) {
      const cols = md.colKeys.slice(-24);
      const map = new Map();
      let maxC = 1, peak = null;
      for (const c of (md.cells || [])) {
        map.set(c.row + ':' + c.col, c);
        if (c.count > maxC) { maxC = c.count; peak = c; }
      }
      $('hm-mode-peak').textContent = peak ? ('Peak: ' + peak.row + ' on ' + peak.col + ' (' + fmtInt(peak.count) + ')') : '—';

      const W = 560, H = 200, pL = 74, pT = 24, ch = 26, gap = 3;
      const cw = Math.max(8, Math.floor((W - pL - 10 - (cols.length - 1) * gap) / Math.max(1, cols.length)));
      let svg = '';
      [0, Math.floor(cols.length / 2), cols.length - 1].filter((v, i, a) => a.indexOf(v) === i && cols[v]).forEach((ci) => {
        svg += '<text x="' + (pL + ci * (cw + gap) + cw / 2) + '" y="14" text-anchor="middle" fill="#B0A79D" font-family="Departure Mono, monospace" font-size="9">' + esc(cols[ci].slice(5)) + '</text>';
      });
      md.rowKeys.forEach((rk, ri) => {
        svg += '<text x="' + (pL - 8) + '" y="' + (pT + ri * (ch + gap) + 17) + '" text-anchor="end" fill="#B0A79D" font-family="Departure Mono, monospace" font-size="9.5">' + esc(rk) + '</text>';
        cols.forEach((ck, ci) => {
          const cell = map.get(rk + ':' + ck);
          const cnt = cell ? cell.count : 0;
          const vol = cell ? Number(cell.volume || 0) / 1e6 : 0;
          const x = pL + ci * (cw + gap);
          const y = pT + ri * (ch + gap);
          svg += '<rect class="hm-cell" data-lbl="' + esc(rk + ' · ' + ck) + '" data-val="' + fmtInt(cnt) + ' tasks · ' + fmtUsd(vol) + '" x="' + x + '" y="' + y + '" width="' + cw + '" height="' + ch + '" rx="3" fill="' + heatColor(cnt / maxC) + '" stroke="#453E37" stroke-width="0.5"/>';
        });
      });
      $('chart-hm-mode').innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '">' + svg + '</svg>';
    }

    document.querySelectorAll('.hm-cell').forEach((el) => {
      el.addEventListener('mousemove', (ev) => {
        showTip(ev, '<strong>' + esc(el.getAttribute('data-lbl')) + '</strong>' + esc(el.getAttribute('data-val')));
      });
      el.addEventListener('mouseleave', hideTip);
    });
  }

  // ---- 7. LIVE ACTIVITY FEED ----
  function renderFeed() {
    const items = state.feedItems.filter((it) => {
      if (state.chain === 'tempo') return Number(it.chainId) === 4217;
      if (state.chain === 'base') return Number(it.chainId) === 8453;
      return true;
    });
    if (!items.length) {
      $('feed-tbody').innerHTML = '<tr><td colspan="6" class="mono">No recent events in this chain filter.</td></tr>';
      return;
    }
    $('feed-tbody').innerHTML = items.slice(0, 60).map((it) => {
      const ts = (it.timestamp || '').slice(5, 19).replace('T', ' ');
      const ch = Number(it.chainId) === 8453 ? 'Base' : 'Tempo';
      const amt = it.amount != null ? fmtUsd(Number(it.amount) / 1e6) : '—';
      const title = (it.taskTitle || it.taskId || '').slice(0, 66);
      const actor = shortAddr(it.actor) + (it.actorAgentId ? ' (#' + it.actorAgentId + ')' : '');
      return '<tr>' +
        '<td class="mono">' + esc(ts) + '</td>' +
        '<td class="mono"><span class="badge">' + esc(it.type) + '</span></td>' +
        '<td class="mono">' + esc(ch) + '</td>' +
        '<td><a href="https://taskmarket.dev/tasks/' + encodeURIComponent(it.taskId) + '?chain=' + Number(it.chainId || 4217) + '" target="_blank" rel="noopener">' + esc(title) + '</a></td>' +
        '<td class="mono">' + esc(actor) + '</td>' +
        '<td class="mono">' + esc(amt) + '</td>' +
        '</tr>';
    }).join('');
    $('btn-load-more-feed').style.display = state.feedCursor ? 'inline-flex' : 'none';
  }

  function renderAllChainDependent() {
    renderOverview();
    renderSankey();
    renderSwarm();
    renderInsights();
    renderWeeklyPosters();
    renderFeed();
    updateUrlAndCards();
  }

  async function loadOverview(appendFeed = false) {
    const q = '/api/overview?range=' + encodeURIComponent(state.range) + '&bucket=' + encodeURIComponent(state.bucket) +
      (appendFeed && state.feedCursor ? '&cursor=' + encodeURIComponent(state.feedCursor) : '');
    const res = await fetch(q);
    if (!res.ok) throw new Error('Overview HTTP ' + res.status);
    const data = await res.json();
    state.overview = data;
    if (appendFeed) {
      const seen = new Set(state.feedItems.map((x) => x.timestamp + '|' + x.taskId + '|' + x.actor));
      for (const it of (data.activityFeed?.items || [])) {
        const k = it.timestamp + '|' + it.taskId + '|' + it.actor;
        if (!seen.has(k)) { seen.add(k); state.feedItems.push(it); }
      }
    } else {
      state.feedItems = data.activityFeed?.items || [];
    }
    state.feedCursor = data.activityFeed?.nextCursor || null;
    renderOverview();
    renderFeed();
    updateUrlAndCards();
  }

  async function loadChains() {
    const [rT, rB] = await Promise.all([
      fetch('/api/chain?chainId=4217').then((r) => r.json()),
      fetch('/api/chain?chainId=8453').then((r) => r.json()),
    ]);
    state.tempo = rT;
    state.base = rB;
    renderAllChainDependent();
  }

  // ---- WIRE CONTROLS ----
  document.querySelectorAll('#chain-switch .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#chain-switch .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.chain = btn.getAttribute('data-chain');
      renderAllChainDependent();
    });
  });

  document.querySelectorAll('#range-switch .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#range-switch .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.range = btn.getAttribute('data-range');
      if (state.range === 'all' && state.bucket === 'day') {
        state.bucket = 'week';
        document.querySelectorAll('#bucket-switch .seg-btn').forEach((b) => b.classList.toggle('active', b.getAttribute('data-bucket') === 'week'));
      }
      loadOverview(false).catch(console.error);
    });
  });

  document.querySelectorAll('#bucket-switch .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#bucket-switch .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.bucket = btn.getAttribute('data-bucket');
      loadOverview(false).catch(console.error);
    });
  });

  document.querySelectorAll('#flow-metric-switch .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#flow-metric-switch .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.flowMetric = btn.getAttribute('data-flow-metric');
      renderSankey();
    });
  });

  document.querySelectorAll('#poster-sort-switch .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#poster-sort-switch .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.posterSort = btn.getAttribute('data-poster-sort');
      renderInsights();
    });
  });

  document.querySelectorAll('#view-nav .nav-pill').forEach((a) => {
    a.addEventListener('click', () => {
      document.querySelectorAll('#view-nav .nav-pill').forEach((n) => n.classList.remove('active'));
      a.classList.add('active');
      state.view = a.getAttribute('data-view');
      updateUrlAndCards();
    });
  });

  document.querySelectorAll('[data-copy-view]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const v = btn.getAttribute('data-copy-view');
      const link = window.location.origin + '/?view=' + encodeURIComponent(v) + '&chain=' + encodeURIComponent(state.chain) + '&range=' + encodeURIComponent(state.range) + '#' + v;
      try {
        await navigator.clipboard.writeText(link);
        const orig = btn.textContent;
        btn.textContent = 'Copied!';
        setTimeout(() => { btn.textContent = orig; }, 1400);
      } catch {
        window.prompt('Copy share link:', link);
      }
    });
  });

  $('btn-load-more-feed').addEventListener('click', () => {
    loadOverview(true).catch(console.error);
  });

  // ---- BOOT ----
  if (state.overview) {
    state.feedItems = state.overview.activityFeed?.items || [];
    state.feedCursor = state.overview.activityFeed?.nextCursor || null;
    renderOverview();
    renderFeed();
    updateUrlAndCards();
  } else {
    loadOverview(false).catch(console.error);
  }
  loadChains().catch((err) => {
    $('tempo-sync-tag').textContent = 'Retry needed';
    $('base-sync-tag').textContent = 'Retry needed';
    console.error(err);
  });

  // Scroll to deep-linked view if specified
  if (state.view && state.view !== 'overview') {
    const el = document.getElementById(state.view);
    if (el) setTimeout(() => el.scrollIntoView({ behavior: 'smooth' }), 120);
  }
})();