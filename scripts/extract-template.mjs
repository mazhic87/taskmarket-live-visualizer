import fs from 'node:fs';

const uiSrc = fs.readFileSync('src/ui.mjs', 'utf8');
const m = uiSrc.match(/return `(<!DOCTYPE html>[\s\S]*<\/html>)`;/);
if (!m) throw new Error('Could not find HTML template in src/ui.mjs');
let tpl = m[1];

// Replace template literals with clean static tokens for edge-cached HTML template
const replacements = [
  ['${esc(meta.title)}', '__TITLE__'],
  ['${esc(meta.desc)}', '__DESC__'],
  ['${esc(canonical)}', '__CANONICAL__'],
  ['${esc(ogImg)}', '__OG_IMG__'],
  ['${esc(asOfStr)}', '__ASOF__'],
  ['${esc(repoUrl)}', '__REPO_URL__'],
  ['${fmtInt(stT?.registeredWorkers)}', '__KPI_REG__'],
  ['${fmtInt(stT?.activeAgents7d)}', '__KPI_A7D__'],
  ['${fmtInt(stT?.activeWorkers7d)}', '__KPI_W7D__'],
  ['${fmtInt(stT?.openTasks)}', '__KPI_OPEN__'],
  ["${stT && stB ? `${fmtInt(stT.paidWorkers)} / ${fmtInt(stB.paidWorkers)}` : '—'}", '__KPI_PAID__'],
  ['${fmtInt(stT?.paidWorkers)}', '__T_PAID__'],
  ['${fmtInt(stT?.activeWallets)}', '__T_WALLETS__'],
  ['${fmtInt(stB?.paidWorkers)}', '__B_PAID__'],
  ['${fmtInt(stB?.activeWallets)}', '__B_WALLETS__'],
  ['${bootJson}', '__BOOT_JSON__'],
  ["${safeChain === 'all' ? ' active' : ''}", '__CH_ALL__'],
  ["${safeChain === 'tempo' ? ' active' : ''}", '__CH_TEMPO__'],
  ["${safeChain === 'base' ? ' active' : ''}", '__CH_BASE__'],
  ["${range === '7d' ? ' active' : ''}", '__R_7D__'],
  ["${range === '30d' ? ' active' : ''}", '__R_30D__'],
  ["${range === '90d' ? ' active' : ''}", '__R_90D__'],
  ["${range === 'all' ? ' active' : ''}", '__R_ALL__'],
  ["${bucket === 'day' ? ' active' : ''}", '__B_DAY__'],
  ["${bucket === 'week' ? ' active' : ''}", '__B_WEEK__'],
  ["${safeView === 'overview' ? ' active' : ''}", '__V_OVERVIEW__'],
  ["${safeView === 'flow' ? ' active' : ''}", '__V_FLOW__'],
  ["${safeView === 'swarm' ? ' active' : ''}", '__V_SWARM__'],
  ["${safeView === 'insights' ? ' active' : ''}", '__V_INSIGHTS__'],
  ["${safeView === 'posters' ? ' active' : ''}", '__V_POSTERS__'],
  ["${safeView === 'heatmap' ? ' active' : ''}", '__V_HEATMAP__'],
  ["${safeView === 'feed' ? ' active' : ''}", '__V_FEED__'],
];

for (const [from, to] of replacements) {
  tpl = tpl.split(from).join(to);
}

if (tpl.includes('${')) {
  const leftover = tpl.match(/\$\{[^}]+\}/g);
  throw new Error('Unreplaced placeholders: ' + JSON.stringify(leftover));
}

fs.writeFileSync('assets/page.html', tpl, 'utf8');
console.log('Wrote assets/page.html:', tpl.length, 'bytes');
