# MedPulse AI — Full-Stack Strict TypeScript Medicine Supply Intelligence Platform

A complete, production-grade **Full-Stack Strict TypeScript** application (Vite + React 18 + Tailwind CSS + Lucide React + Recharts + Zod + Strict TypeScript Node API) built to prevent last-mile essential medicine stockouts and expiry wastage.

## Architecture (Strict One-Way Dependency Graph)

```text
src/shared/ (constants, Zod schemas, typed errors)
   └──▶ src/domain/ (pure forecasting, expiry, redistribution, procurement, explainability, stateStore)
           ├──▶ src/server/ (config, logger, rateLimit, securityHeaders, staticCache, llmClient, router, index)
           └──▶ src/services/apiClient.ts ──▶ src/hooks/useSupplyDashboard.ts ──▶ src/components/* ──▶ src/App.tsx
```

## Five Core Intelligence Modules

1. **Predictive Stockout Intelligence (`src/domain/forecasting.ts`)** — 30-day weighted moving average daily burn rate (60% recent 7d / 40% prior 23d), surge %, DIR, 14-day depletion projection, and Critical (`<5d`), Warning (`5–14d`), and Healthy (`>14d`) tiers.
2. **Medicine Expiry Intelligence (`src/domain/expiry.ts`)** — Batch-level FEFO depletion tracking, at-risk unit counts, financial value at risk, and `REDISTRIBUTE` / `PRIORITIZE FEFO` / `FLAG DISPOSAL` recommendations.
3. **Smart Resource Redistribution Engine (`src/domain/redistribution.ts`)** — Prioritizes near-expiry donor batches (e.g., Facility B Batch `B-402` → Facility A) with a strict batch-allocation ledger preventing over-allocation or double-counted savings, 14-day donor safety buffers, cold-chain verification, Haversine ETA, and human-in-the-loop **Approve / Dismiss** with live Before vs. After impact.
4. **Intelligent Procurement Planning (`src/domain/procurement.ts`)** — Computes `ROP = (Forecasted Daily Demand × Supplier Lead Time) + Safety Stock` and separates `SOLVED VIA REDISTRIBUTION` from `REQUIRES EXTERNAL PROCUREMENT`.
5. **AI Decision Intelligence (`src/domain/explainability.ts`, `src/server/services/llmClient.ts`)** — Plain-English explainability panel (Why, Affected Scope, Action, Impact) working 100% offline with an optional HTTPS-only, Zod-validated LLM provider guarded by `<UNTRUSTED_INPUT>` delimiters.

## Prerequisites & Local Setup

- Node.js 18+ (Node 20 LTS recommended)

```bash
npm install
cp .env.example .env
npm run build
npm start
```

For concurrent hot-reload development:

```bash
npm run dev:server   # Terminal 1 (API on http://127.0.0.1:8000)
npm run dev          # Terminal 2 (Vite React UI on http://localhost:5173)
```

## Mandatory Verification Commands

```bash
npm run typecheck     # tsc --noEmit (strict + noUncheckedIndexedAccess)
npm run lint          # eslint . --ext .ts,.tsx --max-warnings=0
npm run format:check  # prettier --check .
npm test              # vitest run (domain, API security, React Testing Library)
npm run build         # vite build + server tsc build
```

## Environment Variables

See `.env.example`: `APP_HOST`, `APP_PORT`, `ALLOWED_ORIGINS`, `RATE_LIMIT_REQUESTS`, `RATE_LIMIT_WINDOW_SEC`, `MAX_CONCURRENT_REQUESTS`, optional `OPERATOR_API_TOKEN`, and optional HTTPS `LLM_API_URL`, `LLM_API_KEY`, `LLM_MODEL`.

## Docker Deployment

```bash
docker build -t medpulse-ts .
docker run -p 8000:8000 --env-file .env medpulse-ts
```

## Honest Limitations

- Simulation state is stored in memory (`SupplyStateStore`) for zero-setup evaluation; production multi-node hospital networks should replace `SupplyStateStore` with PostgreSQL/Redis persistence.
- Transport ETAs use Haversine great-circle distance heuristics rather than live road-traffic routing APIs.
