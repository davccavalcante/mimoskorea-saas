# Mimos Korea Design · SaaS

> The omnichannel retail command center of Mimos Korea Design.
> Catalog, sales, marketing, finance, logistics, operations, and analytics in a single panel, with an AI assistant (**NHE™**) that answers only with real system data through the internal engine (**HIM™**). Audit-by-design.

[![status: 1.0.1](https://img.shields.io/badge/status-1.0.1-brightgreen)](./CHANGELOG.md)
[![license](https://img.shields.io/badge/license-proprietary-red.svg)](#license)
[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=nextdotjs)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-6_strict--max-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![node](https://img.shields.io/badge/node-%E2%89%A522-success)]()
[![tests](https://img.shields.io/badge/unit-78%20passing-brightgreen)](#quality)
[![e2e](https://img.shields.io/badge/e2e%20%2B%20a11y-17%20passing-brightgreen)](#quality)
[![AI stack](https://img.shields.io/badge/AI-NHE™%20%2B%20HIM™%20(Gemini%20%2B%20Grok)-blueviolet)](#the-ai-layer-nhe--him)

![Executive dashboard with live data from the connected channels](./assets/dashboard-executivo.png)

---

## What this is

**MKD SaaS** is the internal, single-tenant, custom-built panel of the Brazilian retailer [Mimos Korea Design](https://mimoskorea.com.br): 4 physical stores (2 malls in Recife, plus Natal and Aracaju) and 4 online sales channels unified into a single decision surface. Developed by [David C. Cavalcante](https://www.linkedin.com/in/hellodav/) under the [Takk Innovate Studio](https://takk.ag) studio.

The problem it solves is the one that hurts omnichannel retail the most: information scattered across six systems that do not talk to each other, phantom stock that cancels sold orders, ad money with no accountability. Here, every number on every screen traces back to a real source, and the honesty rule is constitutional: a module without an integration declares the empty state instead of inventing a placeholder.

The intelligence layer inherits the **HIM™ → NHE™** architecture from the [TeleologyHI](https://github.com/davccavalcante/TeleologyHI) cosmology, by the same author, applied to retail:

```
User  (Cmd/Ctrl+I on any screen)
   │
   ▼
NHE™   (conversational surface: SSE streaming, pt-BR, the only visible voice)
   │        ask_him(scope, question)
   ▼
HIM™   (read engine: 16 read-only tools, answer_to_nhe contract)
   │
   ▼
Real data  (Linx ERP · WooCommerce · Mercado Livre · Meta · Google Ads · YAML state)
```

The NHE never makes things up: if the information does not exist in the connections, it says it does not have it. Every answer records an audit entry with model, real tokens, and cost in currency.

![NHE answering live with real business data](./assets/nhe-resposta-ao-vivo.png)

---

## Modules

| Module | What it delivers |
|---|---|
| **Executive dashboard** | Orders of the week, aggregated ROAS, monthly revenue, pipeline. Sector-aware: each team sector sees its own panel. |
| **Sales** | Orders from all channels consolidated, reports with CSV/JSON export, channel-by-channel detail (own site, Mercado Livre, Amazon, Shopee). |
| **Products** | Catalog of 8,894 SKUs read from the Linx ERP, per-product record, per-channel pricing, daily price history, cross-channel sync. |
| **Logistics** | Inventory with real stock, Bayesian stockout forecast (days until out + 30-day probability + 90% credible interval), alerts, dispatch queue. |
| **Marketing** | Unified ad channels, efficiency (CAC/CPC/CPM), creative A/B testing with statistical validation (z-test, p-value). |
| **Finance** | Payables/receivables with on-screen CRUD, cash flow, rule-based commissions, physical stores, profitability, taxes. |
| **Analytics** | BI, charts, metric×dimension×period report builder, predictive intelligence, assistant observability. |
| **Operations** | Tasks, kanban, auditable activity trail (FIFO 1000), notification center, team roster with sector coverage. |
| **Settings** | Admin cockpit, integration center with live "Test connection" probes, sector-approved users, automations, exports. |

![Bayesian stockout forecast: days until out, per product](./assets/previsao-de-ruptura.png)

![Creative A/B testing with statistical validation](./assets/teste-ab-criativos.jpg)

---

## Integrated channels

Official connections, each with a probe button that validates live and persists honest status:

| Channel | Role |
|---|---|
| **Linx Microvix** (ERP/POS) | Primary catalog source: 8,894 SKUs, price tables, warehouses. Inline port of the WebService, with throttle and retry. |
| **WooCommerce** (own site) | Orders and products with real stock. Source of truth for online stock. |
| **Mercado Livre** | Orders and listings, OAuth with automatic daily refresh. |
| **Meta Ads** | Campaigns, insights, and creatives (Marketing API). |
| **Google Ads** | Campaigns through REST GAQL. |
| **Shopee · Amazon SP-API · TikTok Ads · X Ads** | Complete clients awaiting external credentials/approval; the panels declare the exact missing step instead of pretending. |

![Integration center with real status and live connection testing](./assets/central-de-integracoes.jpg)

---

## The AI layer (NHE™ + HIM™)

Two agents on the same engine (Google Gemini, with automatic failover to xAI Grok), separated by contract:

- **NHE™** (`lib/ai/nhe.ts`): conversational, SSE streaming, the only surface that talks to the user. Single tool: `ask_him(scope, question)`.
- **HIM™** (`lib/ai/him.ts`): internal read engine with 16 tools, all read-only. Never speaks directly; returns structured JSON through function calling.

Governance uses the open source [`@takk/*`](https://www.npmjs.com/~davccavalcante) ecosystem by the same author:

| Concern | Package |
|---|---|
| Real cost per turn + per-request/day ceiling | [`@takk/treasury`](https://www.npmjs.com/package/@takk/treasury) |
| Answer-contract quality gate | [`@takk/tribunal`](https://www.npmjs.com/package/@takk/tribunal) |
| Behavioural drift (never sees content) | [`@takk/behavioralai`](https://www.npmjs.com/package/@takk/behavioralai) |
| Adaptive retry + persisted circuit breaker | [`@takk/bayesretry`](https://www.npmjs.com/package/@takk/bayesretry) |
| Changepoint detection (BOCD) | [`@takk/bayeschangepoint`](https://www.npmjs.com/package/@takk/bayeschangepoint) |
| Stockout forecasting (Gamma posterior) | [`@takk/bayespredicts`](https://www.npmjs.com/package/@takk/bayespredicts) |
| Token-spend forecasting | [`@takk/tokenforecast`](https://www.npmjs.com/package/@takk/tokenforecast) |
| Loop guardrail | [`@takk/automend`](https://www.npmjs.com/package/@takk/automend) |
| Multi-key pool + multi-model failover + traces + provenance | [`@takk/keymesh`](https://www.npmjs.com/package/@takk/keymesh) · [`@takk/modelchain`](https://www.npmjs.com/package/@takk/modelchain) · [`@takk/glasshouse`](https://www.npmjs.com/package/@takk/glasshouse) · [`@takk/caduceus`](https://www.npmjs.com/package/@takk/caduceus) |

The [`@teleologyhi-sdk/{maic,him,nhe}`](https://github.com/davccavalcante/TeleologyHI) trinity is integrated as an experimental opt-in engine behind a flag, with the legacy engine as default.

Everything is auditable from the interface itself: conversation history with full transcripts, cost per answer, model used, and sealed provenance.

![Auditable assistant conversation history](./assets/nhe-conversas-auditaveis.jpg)

![Marketing efficiency: CAC, CPC, CPM, and campaign health](./assets/marketing-roi.png)

---

## Stack

Next.js 16 (App Router, Cache Components + PPR, Turbopack) · React 19 · TypeScript 6 at maximum strictness (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`) · Tailwind CSS 4 · shadcn/ui + Radix · Biome (lint + format) · zod 4 + react-hook-form · Recharts + TanStack Table · Supabase (authentication only) · versionable YAML persistence with atomic writes (no database, by architectural decision) · conditional Sentry · vitest + Playwright with axe-core (a11y).

Architecture decisions worth highlighting:

- **No database.** All state persists as Zod-validated YAML with atomic writes. Auditable by diff, portable by copy, zero SQL surface.
- **No fake data.** No mocks, no numeric placeholders. The UI declares the honest empty state when an integration does not exist.
- **Layered auth.** Own HMAC-SHA256 session + Supabase, sector-based authorization (Marketing/Sales/Analytics/Logistics/Administration) enforced in the middleware and the navigation, signup approval queue, and sector-bound invite codes.
- **Resilience.** Persisted circuit breaker on crons, Bayesian adaptive retry on integrations, per-user rate limit on the assistant.

---

## Getting started

```bash
git clone https://github.com/davccavalcante/mimoskorea-saas.git
cd mimoskorea-saas
npm ci
cp .env.example .env        # fill in credentials (see the template comments)
npm run dev                  # http://localhost:3000
```

Full quality gate:

```bash
npm run type-check   # tsc --noEmit, 0 errors
npm run lint         # Biome (lint + format), 0 diagnostics
npm test             # vitest
npm run build        # type-check enabled; fails on TS errors
npm run test:e2e     # Playwright + axe-core (against a running server; CI uses a production build)
```

Production deployment runs through a two-step release flow, manually triggered and gated by a confirmation phrase (reviewable tag + GitHub Release, then SSH deploy with smoke tests). The full runbook lives in [`.github/DEPLOYING.md`](./.github/DEPLOYING.md).

---

## Quality

Numbers from the latest full gate run (2026-08-06, real, never estimated):

| Gate | Result |
|---|---|
| `tsc --noEmit` (maximum strictness) | 0 errors |
| Biome (lint + format) | 0 diagnostics |
| vitest | 72/72 across 10 files |
| `next build` (type-check enabled) | exit 0, all pages generated |
| Playwright + axe-core (golden path + a11y, production build) | 17/17 |
| `: any` / `as any` in the codebase | 0 occurrences |

---

## Repository structure

```
mimoskorea-saas/
├── README.md                (this file)
├── CHANGELOG.md             release history
├── app/
│   ├── (app)/               protected panel: 60+ screens across 9 modules
│   ├── (auth)/              login, sector signup, recovery
│   └── api/                 28 routes: NHE (SSE), crons, OAuth, export
├── lib/
│   ├── ai/                  NHE™ + HIM™ + 16 tools + governance + opt-in engine
│   ├── auth/                HMAC session, sectors, invites, guards
│   ├── state/               YAML persistence + Zod schemas + cache
│   ├── integrations/        linx, wordpress, mercadolivre, meta, google-ads,
│   │                        shopee, amazon-spapi, tiktok-ads, x-ads, xai
│   ├── analytics/           curva-gap, changepoint, stockout
│   └── finance/             commissions, taxes, aggregations
├── components/              ai, charts, dashboard, layout, settings, ui
├── tests/e2e/               golden path + accessibility (axe-core)
├── assets/                  screenshots used in this README
└── .github/                 CI, two-step release, deploy, runbook
```

---

## Status

**`1.0.1`.** Green build, full gate passing (78 unit tests across 11 files, 17 e2e + a11y checks against a production build), 5 live data channels, all 9 panel modules finished, NHE™ assistant verified live end-to-end with a real answer and audit trail. Authentication screens surface honest pt-BR messages for provider and network failures. Production publishing goes through the two-step release flow described in [`.github/DEPLOYING.md`](./.github/DEPLOYING.md). The remaining channels (Shopee, Amazon, TikTok, X) have complete clients in the codebase and await exclusively third-party credentials or approval.

---

## Community & support

- **Issues.** For questions about the architecture or this codebase, open a GitHub issue at [`davccavalcante/mimoskorea-saas/issues`](https://github.com/davccavalcante/mimoskorea-saas/issues). This is a proprietary client project: issues are read as feedback, not as a contribution funnel.
- **Security disclosures.** Do NOT open public issues for vulnerabilities. Email [`davcavalcante@proton.me`](mailto:davcavalcante@proton.me) with the prefix `[SECURITY]`; fix and disclosure are coordinated privately.
- **Professional dialogue.** For conversations about building a system like this for your company (omnichannel retail panels, AI layers with NHE™/HIM™ governance, audit-by-design), the canonical channel is email to the author ([`davcavalcante@proton.me`](mailto:davcavalcante@proton.me)) or DM via [LinkedIn](https://www.linkedin.com/in/hellodav/).

---

## Author

Created by **David C. Cavalcante**: [davcavalcante@proton.me](mailto:davcavalcante@proton.me) (preferred) · [linkedin.com/in/hellodav](https://linkedin.com/in/hellodav) · [takk.ag](https://takk.ag/) · [say@takk.ag](mailto:say@takk.ag) (Takk relay).

---

## See also

- **[TeleologyHI](https://github.com/davccavalcante/TeleologyHI)**: the three-layer hybrid intelligence system (MAIC™ → HIM™ → NHE™) whose cosmology powers this project's AI layer.
- The author's research papers: [The Soul of the Machine](https://philarchive.org/rec/CRTTSO) · [Beyond Consciousness in LLMs](https://philarchive.org/rec/CRTBCI) · [The Cave of Silence](https://philarchive.org/rec/CRTTCO).
- The [`@takk/*` package ecosystem](https://www.npmjs.com/~davccavalcante) on npm: Bayesian governance, resilience, and observability primitives used in production here.
- Hugging Face organization: [TeleologyHI](https://huggingface.co/TeleologyHI).
- GitHub: [davccavalcante](https://github.com/davccavalcante) / [Takk8IS](https://github.com/Takk8IS).

---

## Sponsors

Join us on our journey as we continue to innovate and create groundbreaking solutions. Your support is the cornerstone of our success!

Support us with USDT (TRC-20): `TS1vuhMAhFpbd7y68cu5ZtP9PsXVmZWmeh`

Sponsor on GitHub: [Sponsor](https://github.com/sponsors/davccavalcante)

## License

This is a **proprietary client project** developed by **Takk Innovate Studio** for **Mimos Korea Design**. The source code is publicly visible for reading, evaluation, and portfolio purposes only. No right to use, copy, modify, distribute, or create derivative works is granted. All rights reserved.

The marks **MAIC™**, **HIM™**, **NHE™**, **TeleologyHI™**, and **Takk™** are trademarks of **David C. Cavalcante**. Any use of these marks requires a separate written licence.

**MAIC™ (Massive Artificial Intelligence Consciousness)** is a systemic intelligence framework designed to coordinate, supervise, and govern large-scale artificial intelligence ecosystems. It provides global context awareness, alignment, and orchestration across multiple models, agents, and decision layers, ensuring coherence, risk control, and compliance throughout complex AI operations.

**HIM™ (Hybrid Intelligence Model)** is a hybrid intelligence layer that integrates artificial intelligence systems with human-defined logic, rules, heuristics, and strategic intent. HIM™ functions as a passive cognitive core, responsible for interpreting objectives, refining intent, and structuring decision-making processes before and after AI model execution. In this project, HIM™ is the internal read-only engine that grounds every NHE™ answer in real system data.

**NHE™ (Non-Human Entity)** refers to a non-human cognitive entity with a defined functional identity and operational agency within an AI ecosystem. An NHE™ is not classified as artificial intelligence in isolation, but as an autonomous or semi-autonomous entity that operates through coordinated intelligence layers, interacting with systems, users, and environments while maintaining a non-anthropomorphic identity. In this project, NHE™ is the conversational surface the team talks to.

## Privacy safeguards

This platform is designed and operated in alignment with role-based access control (RBAC) principles, the Brazilian LGPD, and ISO/IEC 42001-aligned governance. Data handling follows strict policies: sector-scoped access enforced at the middleware layer, segregation of duties between the global administrator and sector users, and tamper-evident audit trails for every AI interaction (model, tokens, cost, and transcript). This project enforces an explicit policy of not using personal or customer data for training or improving MAIC™, HIM™, or NHE™. Secrets, live business state, and customer data never enter this repository: they are excluded by design and verified before every release. Behavioural observability never captures conversation content, only numbers and labels.
