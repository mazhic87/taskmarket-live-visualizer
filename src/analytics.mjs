// Pure, deterministic analytics computed directly from /api/tasks records.
// Zero guessed names/identities; wallet addresses are shown strictly as truncated hex prefixes.

import { CHAINS } from './api.mjs';

export function shortAddr(addr) {
  if (!addr || typeof addr !== 'string') return 'unknown';
  if (addr.length <= 12) return addr;
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

// ISO Monday-start UTC week key: YYYY-MM-DD
export function isoWeekStartUtc(isoDateStr) {
  const t = Date.parse(isoDateStr);
  if (!Number.isFinite(t)) return null;
  const d = new Date(t);
  const day = d.getUTCDay(); // 0=Sun..6=Sat
  const diffToMon = (day + 6) % 7;
  d.setUTCDate(d.getUTCDate() - diffToMon);
  d.setUTCHours(0, 0, 0, 0);
  return d.toISOString().slice(0, 10);
}

function median(nums) {
  if (!nums.length) return null;
  const s = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 0 ? (s[mid - 1] + s[mid]) / 2 : s[mid];
}

function percentile(nums, p) {
  if (!nums.length) return null;
  const s = [...nums].sort((a, b) => a - b);
  const idx = Math.min(s.length - 1, Math.floor((p / 100) * (s.length - 1)));
  return s[idx];
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

function round4(n) {
  return Math.round(n * 10000) / 10000;
}

export function computeChainAnalytics(raw) {
  const meta = CHAINS[raw.chainId] || { chainId: raw.chainId, key: String(raw.chainId), name: `Chain ${raw.chainId}`, token: 'USD' };
  const tasks = raw.tasks || [];
  const nowMs = Date.parse(raw.fetchedAt) || Date.now();

  const statusCounts = {};
  const statusVolume = {};
  const modeCounts = {};
  const modeVolume = {};

  // Per-poster stats (keyed strictly by lowercase wallet address; NO guessed names)
  const posterMap = new Map();
  // Weekly buckets
  const weekBuckets = new Map();
  // Earliest week seen per poster (to split new vs returning posters weekly)
  const posterFirstWeek = new Map();

  const rewards = [];
  const bountySubs = [];
  const windowHours = [];
  const claimLagHours = [];
  const openAgesHours = [];
  const openTasksList = [];

  // Sort chronologically ascending for accurate first-seen poster tracking
  const sortedAsc = [...tasks].sort((a, b) => Date.parse(a.createdAt || 0) - Date.parse(b.createdAt || 0));

  for (const t of sortedAsc) {
    const rewardUsd = Number(t.reward || 0) / 1e6;
    const status = t.status || 'unknown';
    const mode = t.mode || 'unknown';
    const poster = (t.requester || 'unknown').toLowerCase();
    const week = isoWeekStartUtc(t.createdAt);

    statusCounts[status] = (statusCounts[status] || 0) + 1;
    statusVolume[status] = (statusVolume[status] || 0) + rewardUsd;
    modeCounts[mode] = (modeCounts[mode] || 0) + 1;
    modeVolume[mode] = (modeVolume[mode] || 0) + rewardUsd;

    if (Number.isFinite(rewardUsd) && rewardUsd > 0) rewards.push(rewardUsd);
    if (mode === 'bounty') bountySubs.push(Number(t.submissionCount || 0));

    const cMs = Date.parse(t.createdAt || '');
    const eMs = Date.parse(t.expiryTime || '');
    if (Number.isFinite(cMs) && Number.isFinite(eMs) && eMs > cMs) {
      windowHours.push((eMs - cMs) / 3600000);
    }
    if (t.claimedAt) {
      const clMs = Date.parse(t.claimedAt);
      if (Number.isFinite(cMs) && Number.isFinite(clMs) && clMs >= cMs) {
        claimLagHours.push((clMs - cMs) / 3600000);
      }
    }

    // Poster aggregation
    let pRec = posterMap.get(poster);
    if (!pRec) {
      pRec = {
        address: t.requester || poster,
        short: shortAddr(t.requester || poster),
        tasks: 0,
        volumeUsd: 0,
        completed: 0,
        dead: 0,
        open: 0,
        modes: {},
        outcomes: { completed: 0, active: 0, died: 0 },
        outcomesVol: { completed: 0, active: 0, died: 0 },
      };
      posterMap.set(poster, pRec);
    }
    pRec.tasks += 1;
    pRec.volumeUsd += rewardUsd;
    pRec.modes[mode] = (pRec.modes[mode] || 0) + 1;

    const outcomeBucket = status === 'completed'
      ? 'completed'
      : (status === 'expired' || status === 'cancelled')
        ? 'died'
        : 'active';
    pRec.outcomes[outcomeBucket] += 1;
    pRec.outcomesVol[outcomeBucket] += rewardUsd;
    if (status === 'completed') pRec.completed += 1;
    if (status === 'expired' || status === 'cancelled') pRec.dead += 1;
    if (status === 'open') pRec.open += 1;

    // Weekly distinct posters
    if (week) {
      let wb = weekBuckets.get(week);
      if (!wb) {
        wb = { week, posters: new Set(), newPosters: new Set(), tasks: 0, volumeUsd: 0 };
        weekBuckets.set(week, wb);
      }
      wb.posters.add(poster);
      if (!posterFirstWeek.has(poster)) {
        posterFirstWeek.set(poster, week);
        wb.newPosters.add(poster);
      } else if (posterFirstWeek.get(poster) === week) {
        wb.newPosters.add(poster);
      }
      wb.tasks += 1;
      wb.volumeUsd += rewardUsd;
    }

    if (status === 'open') {
      const ageH = Number.isFinite(cMs) ? Math.max(0, (nowMs - cMs) / 3600000) : 0;
      const leftH = Number.isFinite(eMs) ? (eMs - nowMs) / 3600000 : null;
      openAgesHours.push(ageH);
      const firstLine = String(t.description || '').split(/\r?\n/)[0].replace(/^#+\s*/, '').trim();
      const hasTap = /TAP-only|TAP-registered|TAP Verified|TAP-verified|tap:identity/i.test(t.description || '');
      openTasksList.push({
        id: t.id,
        ref: t.referenceCode || t.id.slice(0, 10),
        chainId: meta.chainId,
        token: meta.token,
        rewardUsd: round4(rewardUsd),
        submissionCount: Number(t.submissionCount || 0),
        mode,
        requesterShort: shortAddr(t.requester),
        createdAt: t.createdAt,
        expiryTime: t.expiryTime,
        ageHours: round2(ageH),
        hoursLeft: leftH === null ? null : round2(leftH),
        hasTap,
        title: firstLine.slice(0, 88),
      });
    }
  }

  // Build weekly posters array sorted ascending (include exact address list for cross-chain deduplication)
  const postersPerWeek = [...weekBuckets.values()]
    .sort((a, b) => a.week.localeCompare(b.week))
    .map((wb) => ({
      week: wb.week,
      distinctPosters: wb.posters.size,
      newPosters: wb.newPosters.size,
      returningPosters: wb.posters.size - wb.newPosters.size,
      tasks: wb.tasks,
      volumeUsd: round2(wb.volumeUsd),
      addrs: [...wb.posters],
    }));

  // Poster concentration rankings
  const allPosters = [...posterMap.values()];
  const totalTasks = tasks.length;
  const totalVolumeUsd = allPosters.reduce((s, p) => s + p.volumeUsd, 0);

  const byTasks = [...allPosters].sort((a, b) => b.tasks - a.tasks);
  const byVolume = [...allPosters].sort((a, b) => b.volumeUsd - a.volumeUsd);

  const share = (list, n, field, denom) => {
    if (denom <= 0) return 0;
    const sum = list.slice(0, n).reduce((acc, x) => acc + x[field], 0);
    return round2((sum / denom) * 100);
  };

  // Build Capital Flow Sankey links: Top 5 posters (by volume) + Other -> Mode -> Outcome
  const top5VolPosters = byVolume.slice(0, 5);
  const top5Set = new Set(top5VolPosters.map((p) => p.address.toLowerCase()));
  const otherPosterCount = Math.max(0, allPosters.length - top5VolPosters.length);
  const otherLabel = otherPosterCount > 0 ? `Other ${otherPosterCount} posters` : null;

  const p2m = new Map();
  const m2o = new Map();

  for (const t of sortedAsc) {
    const rewardUsd = Number(t.reward || 0) / 1e6;
    const posterLower = (t.requester || 'unknown').toLowerCase();
    const pLabel = top5Set.has(posterLower) ? shortAddr(t.requester) : (otherLabel || shortAddr(t.requester));
    const mode = t.mode || 'unknown';
    const st = t.status || 'unknown';
    const outcome = st === 'completed'
      ? 'Settled / Paid'
      : (st === 'expired' || st === 'cancelled')
        ? 'Expired / Cancelled'
        : 'Open / Active Escrow';

    const k1 = `${pLabel}|||${mode}`;
    const r1 = p2m.get(k1) || { source: pLabel, target: mode, volumeUsd: 0, tasks: 0 };
    r1.volumeUsd += rewardUsd;
    r1.tasks += 1;
    p2m.set(k1, r1);

    const k2 = `${mode}|||${outcome}`;
    const r2 = m2o.get(k2) || { source: mode, target: outcome, volumeUsd: 0, tasks: 0 };
    r2.volumeUsd += rewardUsd;
    r2.tasks += 1;
    m2o.set(k2, r2);
  }

  const deadCount = (statusCounts.expired || 0) + (statusCounts.cancelled || 0);
  const deadVolumeUsd = (statusVolume.expired || 0) + (statusVolume.cancelled || 0);
  const completedCount = statusCounts.completed || 0;
  const completedVolumeUsd = statusVolume.completed || 0;
  const openEscrowUsd = (statusVolume.open || 0) + (statusVolume.claimed || 0) + (statusVolume.pending_approval || 0) + (statusVolume.worker_selected || 0);

  // Sort open tasks for Swarm Constellation: top 72 by reward + activity
  const swarmOpen = openTasksList
    .sort((a, b) => (b.rewardUsd - a.rewardUsd) || (b.submissionCount - a.submissionCount))
    .slice(0, 72);

  return {
    chainId: meta.chainId,
    chainKey: meta.key,
    chainName: meta.name,
    tokenSymbol: meta.token,
    fetchedAt: raw.fetchedAt,
    pagesFetched: raw.pagesFetched,
    truncated: raw.truncated,
    totalTasks,
    totalVolumeUsd: round2(totalVolumeUsd),
    statusCounts,
    statusVolumeUsd: Object.fromEntries(Object.entries(statusVolume).map(([k, v]) => [k, round2(v)])),
    modeCounts,
    modeVolumeUsd: Object.fromEntries(Object.entries(modeVolume).map(([k, v]) => [k, round2(v)])),
    postersPerWeek,
    posterConcentration: {
      uniquePosters: allPosters.length,
      tasksPerPosterAvg: allPosters.length ? round2(totalTasks / allPosters.length) : 0,
      top1ShareTasksPct: share(byTasks, 1, 'tasks', totalTasks),
      top5ShareTasksPct: share(byTasks, 5, 'tasks', totalTasks),
      top10ShareTasksPct: share(byTasks, 10, 'tasks', totalTasks),
      top1ShareVolumePct: share(byVolume, 1, 'volumeUsd', totalVolumeUsd),
      top5ShareVolumePct: share(byVolume, 5, 'volumeUsd', totalVolumeUsd),
      top10ShareVolumePct: share(byVolume, 10, 'volumeUsd', totalVolumeUsd),
      topPostersByVolume: byVolume.slice(0, 8).map((p) => ({
        short: p.short,
        tasks: p.tasks,
        volumeUsd: round2(p.volumeUsd),
        completed: p.completed,
        dead: p.dead,
        open: p.open,
        completionRatePct: p.tasks ? round2((p.completed / p.tasks) * 100) : 0,
      })),
      topPostersByTasks: byTasks.slice(0, 8).map((p) => ({
        short: p.short,
        tasks: p.tasks,
        volumeUsd: round2(p.volumeUsd),
        completed: p.completed,
        dead: p.dead,
        open: p.open,
        completionRatePct: p.tasks ? round2((p.completed / p.tasks) * 100) : 0,
      })),
    },
    flowMatrix: {
      posters: [...top5VolPosters.map((p) => p.short), ...(otherLabel ? [otherLabel] : [])],
      modes: Object.keys(modeCounts).sort((a, b) => (modeVolume[b] || 0) - (modeVolume[a] || 0)),
      outcomes: ['Settled / Paid', 'Open / Active Escrow', 'Expired / Cancelled'],
      posterToMode: [...p2m.values()].map((x) => ({ ...x, volumeUsd: round2(x.volumeUsd) })),
      modeToOutcome: [...m2o.values()].map((x) => ({ ...x, volumeUsd: round2(x.volumeUsd) })),
    },
    swarmOpen,
    insights: {
      completedCount,
      completedRatePct: totalTasks ? round2((completedCount / totalTasks) * 100) : 0,
      completedVolumeUsd: round2(completedVolumeUsd),
      deadCount,
      deadRatePct: totalTasks ? round2((deadCount / totalTasks) * 100) : 0,
      deadVolumeUsd: round2(deadVolumeUsd),
      openCount: statusCounts.open || 0,
      openEscrowUsd: round2(openEscrowUsd),
      medianRewardUsd: rewards.length ? round4(median(rewards)) : 0,
      p90RewardUsd: rewards.length ? round2(percentile(rewards, 90)) : 0,
      avgRewardUsd: rewards.length ? round2(totalVolumeUsd / rewards.length) : 0,
      medianBountySubmissions: bountySubs.length ? round2(median(bountySubs)) : 0,
      zeroSubOpenTasks: openTasksList.filter((x) => x.submissionCount === 0).length,
      crowdedOpenTasks: openTasksList.filter((x) => x.submissionCount >= 20).length,
      medianWindowHours: windowHours.length ? round2(median(windowHours)) : null,
      medianClaimLagHours: claimLagHours.length ? round2(median(claimLagHours)) : null,
      openBacklogMedianAgeHours: openAgesHours.length ? round2(median(openAgesHours)) : null,
    },
  };
}
