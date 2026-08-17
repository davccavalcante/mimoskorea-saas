# Changelog

Release log of MKD SaaS, the omnichannel panel of Mimos Korea Design.
Format inspired by [Keep a Changelog](https://keepachangelog.com/); dates in UTC.
The engineering history prior to the first public release is kept in internal documentation.

## [1.0.1] - 2026-08-17T05:02:05Z

Production authentication fix plus the hardening and polish pass over the whole codebase (every source file reviewed end to end), verified by the full gate: `tsc` 0 errors, Biome 0 diagnostics, vitest 78/78 across 11 files, `next build` with type-check enabled, Playwright + axe-core 17/17 against a production build.

### Fixed

- Authentication screens no longer leak raw provider errors: when the authentication service cannot be reached over the network, the sign-in, sign-up, and password screens now render an honest pt-BR message instead of a raw "fetch failed", and known provider rejections (wrong credentials, unconfirmed e-mail, duplicate sign-up, rate limiting) are translated; the original message is logged server-side for diagnostics.
- Sign-up no longer reports success when the identity could not be created at the provider (in that state no confirmation e-mail would ever arrive and the person could not log in); the failure is surfaced honestly.
- Password recovery no longer claims the e-mail was sent when the provider call failed.

### Security

- A session from the password-recovery flow can no longer browse the panel on its own: only the signed local session, minted exclusively for approved users, grants pages — the middleware rejects everything else, the recovery flow now issues the proper session for approved users (and drops it with an honest message for pending ones), and a rejected login leaves no cookies behind.
- Sector-based authorization now also covers the data API routes, mirroring the page map: exports and integration connect/disconnect are Administration-only, and each sector-bound route matches its page.
- Cron authentication uses constant-time token comparison; the Meta Ads token travels in the `Authorization` header instead of the query string.

### Interface

- The Mimos Korea Design logo is now in the brand colors (lime-green and purple accents through design tokens) and larger in the sidebar, the sign-in screens, and the browser-tab icon.
- The topbar search is a real trigger for the command palette; the notification bell is a working shortcut for administrators; inert placeholder controls were removed.
- Screen-reader labels of the UI primitives localized to pt-BR; table sorting is keyboard-accessible; leftover technical jargon and stale version badges removed from rendered copy.

### Honesty and correctness

- Channel statuses shown in finance aggregation and in the assistant's capability panel are derived from the live integration state instead of hard-coded claims, and the assistant's Finance domain lists its real data sources.
- Sub-path production fixes for every URL the framework does not prefix on its own: report and export downloads, integration disconnect forms, the password-recovery link, and internal self-calls.
- A maintenance smoke script that could overwrite the live integration state now round-trips through a dedicated scratch file.

### Tests

- 78 unit tests across 11 files (authentication error translation and sector API coverage added); the CI end-to-end job seeds a minimal schema-valid catalog fixture so the golden path asserts real rows on a fresh runner.

## [1.0.0-canary] - 2026-08-05T17:30:00Z

First public release of the system: the complete panel, the AI layer, and the production delivery flow. Everything listed below is implemented, covered by the quality gate (`tsc` 0 errors, Biome 0 diagnostics, vitest 67/67 across 10 files, `next build` 95/95 pages with type-check enabled, Playwright + axe-core 17/17), and verified live against the real server.

### Panel (9 modules, 60+ screens)

- **Sector-aware executive dashboard**: overview with orders of the week, aggregated ROAS, monthly revenue, and pipeline, all fed by the live channels; each team sector (Sales, Marketing, Logistics, Analytics, Administration) sees a panel dedicated to its work; the administrator can preview any sector's panel.
- **Sales**: executive overview with KPIs and pace; orders from all channels consolidated into a single searchable table; reports with revenue by channel, status distribution, and largest orders, with CSV/JSON export; dedicated pages per channel (own site, Mercado Livre, Amazon, Shopee) with item-by-item order detail.
- **Products**: complete catalog read from the Linx ERP (8,894 SKUs) with search and filters by department and brand; individual product record; per-channel pricing comparing the site and Mercado Livre with no invented heuristics; price history with an automatic daily snapshot; cross-channel presence sync; variants with KPIs.
- **Logistics**: inventory with the online channel's real stock; stockout forecast by a Bayesian model (Gamma posterior over daily demand) with days until stockout, 30-day probability, and 90% credible interval; stock alert center; actionable dispatch queue; Linx bridge showing catalog, price tables, and warehouses with automatic and on-demand refresh.
- **Marketing**: unified ad-channel panel; efficiency and return with CAC, CPC, CPM, and per-campaign health; creative A/B testing with statistical validation (z-test with p-value); dedicated Meta, Google, TikTok, and X pages.
- **Finance**: payables and receivables with create, settle, and remove directly in the interface (react-hook-form + zod); cash flow; rule-based commissions; physical stores panel; profitability; taxes.
- **Analytics**: hub with real KPIs; BI; chart gallery; metric×dimension×period report builder with pt-BR labels, a valid-combination matrix, and export; predictive intelligence with what-if scenarios; "invisible champions" panel with an honest catalog cross-reference diagnosis.
- **Operations**: tasks; kanban board; system activity trail (FIFO 1000) with search, type filters, and pagination; notification center aggregating integration errors, alerts, and signups pending approval; team roster with sector coverage and last access.
- **Settings**: administrator cockpit with live KPIs; integration center with real per-channel status and a "Test connection" probe that validates live and persists the result; user management with an approval queue; automations; export center.

### AI layer (NHE™ + HIM™)

- **NHE™**, a conversational assistant in pt-BR available on any screen via `Cmd/Ctrl+I`: token-by-token SSE streaming, answers exclusively with real system data and declares when the information does not exist.
- **HIM™**, an internal read engine with 16 tools, all read-only, answering the NHE through a structured function-calling contract; it never talks to the user.
- Google Gemini engine with a multi-key pool and automatic failover to xAI Grok; graceful degradation with a friendly message when both primary and failover fail.
- Full governance through the `@takk/*` ecosystem: real cost per turn with per-request and per-day ceilings, answer-contract quality gate, behavioural drift observation that never sees content, Bayesian adaptive retry, persisted circuit breaker on crons, token-spend forecasting, loop guardrail, changepoint detection, and stockout forecasting.
- Turn observability with agent-graph traces and sealed model provenance; a dedicated panel with cost per answer in currency.
- Auditable conversation history: list with search and pagination, full per-thread transcript with author, tools used, and timestamps.
- Daily audit with model, real tokens, and cost; a 30 messages/min per-user rate limit; the experimental `@teleologyhi-sdk/*` trinity engine integrated as an opt-in behind a flag, with the legacy engine as default.

### Data integrations

- **Linx Microvix (ERP)**: inline port of the WebService with throttle and retry; catalog snapshot in NDJSON with daily and on-demand refresh.
- **WooCommerce (own site)**: orders and products with real stock; source of truth for online stock.
- **Mercado Livre**: orders and listings with automatic daily OAuth token renewal.
- **Meta Ads**: campaigns, insights, and creatives through the Marketing API with a non-expiring system-user token.
- **Google Ads**: campaigns through REST GAQL under an MCC.
- **Shopee, Amazon SP-API, TikTok Ads, and X Ads**: complete clients in the codebase, awaiting exclusively third-party credentials or approval; the corresponding panels state precisely which external step is missing.
- Marketing fan-out with `Promise.allSettled` over the ad channels; connection probes persist honest per-channel status.

### Authentication and security

- Own session signed with HMAC-SHA256 (httpOnly cookie, 7 days) plus Supabase as the authentication provider (auth only; no business data).
- Sector-based authorization enforced in the middleware and the navigation: five sectors, with the global administrator seeing everything.
- Signup with an administrator approval queue; sector-bound invite codes with auto-approval (whoever joins through an invite lands in the code's sector, with no way to pick broader access); transactional authentication emails with the brand's visual identity.
- Every API route protected by a session guard on the first line; crons by Bearer token; webhook by HMAC; OAuth callbacks validated by a state cookie.
- State persisted as Zod-validated YAML with atomic writes; no database by architectural decision; secrets and live state excluded from the repository by design.

### Production and delivery

- Build-time configurable `basePath` to serve the panel under a sub-path of the client's domain behind Nginx, with fixes for every spot Next does not prefix on its own (the assistant's client-side fetch, middleware redirects, OAuth redirect_uri with a single source).
- GitHub Actions CI/CD: full gate on every push and pull request; a two-step release flow manually triggered with a confirmation phrase (step 1 creates a reviewable tag and GitHub Release; step 2 verifies tag and release, runs the gate, deploys over SSH with a production build, PM2, and smoke tests, and marks the release as in production); e2e suite with a real server and an ephemeral environment; Dependabot with majors reserved for human review.
- Complete operational publishing runbook: prerequisites, reverse-proxy configuration, server crons, release flow, tag-based rollback, and a diagnostics table.
- The deploy refuses to run without the essential variables on the server and refuses configuration that would publish state to public storage.

### Quality and accessibility

- TypeScript 6 at maximum strictness, zero `any` in the codebase; Biome as the single linter and formatter; 67 unit tests across 10 files covering finance, Bayesian analytics, resilience, AI keys, and sectors; production build with type-check enabled generating 95 pages; golden path and accessibility (axe-core) with real login across 17 e2e tests.
- Constitutional honest-data rule: no mocks, no numeric placeholders; modules without integrations declare the empty state; every number displayed traces back to a real source.
