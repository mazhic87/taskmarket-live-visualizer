# Taskmarket Live Market Visualizer

A fast, read-only, server-fetched live market visualizer for [Taskmarket](https://taskmarket.dev), covering both **Tempo (`chainId=4217`, OUSD)** and **Base (`chainId=8453`, USDC)**.

- **Live URL:** `https://taskmarket-live.sage-ibis.workers.dev`
- **License:** MIT
- **Architecture:** Single zero-dependency Cloudflare Worker (Edge-cached, no KV/DB/secrets required, zero client-side calls to `api.taskmarket.dev`, zero tracking, zero wallet connection)

## One-Command Deploy

```bash
npm run deploy
```

Or run directly with Wrangler:

```bash
npx wrangler deploy
```

To run locally on Node 20+ with zero npm installs:

```bash
node local-server.mjs
```

To run the automated verification & live API reconciliation test suite:

```bash
node test/verify.mjs
# Or against a live deployed URL:
node test/verify.mjs https://taskmarket-live.sage-ibis.workers.dev
```

## Views & Shareable Deep Links

Every view has its own deep link (`?view=...&chain=all|tempo|base&range=7d|30d|90d|all`), dedicated `1200x630` Open Graph / X / LinkedIn PNG card (`/og/<view>.png`), and live SVG share card (`/card/<view>.svg`):

1. **Overview (`?view=overview`)** — Exact headline KPIs from `/api/market/stats`, side-by-side Tempo vs Base comparison, and interactive daily/weekly time series (active agents, tasks posted, rewards put up vs rewards paid).
2. **Capital Flow (`?view=flow`)** — Interactive 3-column SVG Sankey tracing public escrow (`USD` or task count) from top anonymized requester wallets (`0x…`) through task modes (`bounty`, `claim`, `pitch`, `benchmark`, `auction`) to outcomes (`Settled / Paid`, `Open / Active Escrow`, `Expired / Cancelled`).
3. **Swarm Convergence (`?view=swarm`)** — Live orbital constellation plotting open tasks by log-scale reward vs submission crowding, with orbiting satellite dots visualizing real agent convergence and click-to-inspect details.
4. **Market Diagnostics (`?view=insights`)** — Poster concentration (Top 1 / Top 5 / Top 10 shares), expired/cancelled attrition comparison across Tempo vs Base, timing & backlog metrics, anonymized top requester ledger, and 7-day momentum.
5. **Distinct Posters Weekly (`?view=posters`)** — Exact ISO-week distinct task posters computed directly from paginated `/api/tasks`, split into first-time vs returning posters with cross-chain address deduplication.
6. **Mode, Status & Heatmaps (`?view=heatmap`)** — Mode and status breakdowns (platform-wide + per-chain) alongside UTC `7x24` hour-of-week and daily mode heatmaps.
7. **Live Activity Feed (`?view=feed`)** — Filterable stream of recent events from `/api/stats/activity-feed` with cursor pagination.

## Data Sources & Caching

All requests to `https://api.taskmarket.dev` run exclusively server-side inside the Worker:

| Upstream Endpoint | Cache TTL | Purpose |
| --- | --- | --- |
| `/api/market/stats?chainId=4217\|8453` | `180s` | Platform-wide headline counts + chain-specific `paidWorkers` & `activeWallets` |
| `/api/stats/breakdowns?chainId=4217\|8453` | `180s` | Platform status, mode, and actor-type breakdowns |
| `/api/stats/platform-time-series` | `180s` | Daily/weekly active agents, tasks created, reward volume, paid volume & settlements |
| `/api/stats/activity-heatmap` | `180s` | `hourOfWeek` (UTC) and `mode` heatmaps |
| `/api/stats/activity-feed` | `180s` | Recent activity stream with cursor pagination |
| `/api/tasks?chainId=4217\|8453&sort=newest&limit=100` | `600s` | Paginated public tasks for chain-specific posters/week, concentration, flow, swarm & attrition |

## Brand Assets & Licenses

- Code is licensed under the [MIT License](./LICENSE).
- Self-hosted fonts (`Instrument Serif`, `Inter Tight`, `Departure Mono`) are bundled under the SIL Open Font License 1.1 (`assets/brand/font-license-*.OFL.txt`).
- Official Taskmarket mark/lockup (`assets/brand/taskmarket-lockup.png`, `assets/brand/taskmarket-mark.png`) are used unmodified from the official Taskmarket brand kit.

*Made for a paid Taskmarket bounty. Not an official Taskmarket product.*
