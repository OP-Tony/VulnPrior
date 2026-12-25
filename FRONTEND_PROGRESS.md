# Frontend Build Progress Checkpoint

Updated after every verified step so work can resume cleanly after an unexpected power loss.

## Design & Architecture Decisions (Confirmed by User)
- **Team model:** Collaborative / no fixed individual roles — keep code modular, well-typed, and easy for any team member to edit.
- **Stack:** Next.js 14.2.29 (App Router) + React 18.3.1 + TypeScript 5.8 + Tailwind CSS 3.4 + Recharts 2.15 + Lucide React.
- **Theme:** Dual theme toggle (`dark` obsidian-aurora SOC default + `light` crisp studio-glass mode), persisted in `localStorage`.
- **Visual Direction:** Fresh, energetic, high-craft aesthetic (Space Grotesk display + Inter UI + JetBrains Mono tabular metrics, subtle gradient/aurora accents, crisp 1px glass surfaces, disciplined semantic risk colors).
- **Academic Integrity Rules:**
  - Keep `CVSS`, `EPSS`, `ML P(KEV)`, `KEV`, and `vendor_priority_raw` as separate uncollapsed signals.
  - Surface explicit Signal Conflict badges (`HIGH_CVSS_LOW_EPSS`, `LOWER_CVSS_ACTIVE_EXPLOIT`, `ATTRIBUTION_AMBIGUOUS`, etc.).
  - 3-state exploitation attribution (`CONFIRMED_CVE_EXPLOITED`, `PRODUCT_EXPLOITED_CVE_UNCERTAIN`, `NO_CONFIRMED_EXPLOITATION_EVIDENCE`).
  - Guarded remediation closure requiring mandatory residual-risk checklist items.
  - Persistent proxy disclaimer on ML probabilities + `PREVIEW / MOCK DATA` badge on Benchmark Lab.
- **Routes:**
  1. `/` — Executive Triage Queue + KPI strip + filters + live What-If Policy Simulator drawer.
  2. `/findings/[id]` — Finding Detail, Raw Signal Reconciliation, Timestamps, SHAP chart, Rule Trace, Residual-Risk Checklist & Immutable Audit Log.
  3. `/assets` — Web-App Asset Registry, Context Editor & Finding Ingest/Scope Matcher.
  4. `/residual` — Residual-Risk & Remediation Board (`PATCHED_UNVERIFIED` / `RESIDUAL_CHECKS_PENDING`).
  5. `/benchmark` — Benchmark & Evaluation Lab (`PREVIEW / MOCK DATA`) + live `CS1`–`CS4` acceptance checks.

## Checkpoints
- [x] **CP-01:** Configs (`package.json`, `tsconfig.json`, `next.config.mjs`, `postcss.config.mjs`, `tailwind.config.ts`, `.env.example`) and core libs (`utils.ts`, `types.ts`, `policy-engine.ts`) verified intact.
- [x] **CP-02:** `npm install` completed cleanly (143 packages, `package-lock.json` committed in `93efe76`).
- [x] **CP-03:** `src/lib/mock-data.ts`, `src/lib/api.ts`, `src/lib/store.tsx` created and committed (`fc3efae`).
- [x] **CP-04:** `src/app/globals.css`, `src/app/layout.tsx`, `src/components/ThemeProvider.tsx`, `src/components/AppShell.tsx`, `src/components/SignalBadges.tsx` created and committed (`a914895`).
- [x] **CP-05:** `/` Triage Queue + `PolicySimulatorDrawer.tsx` created and committed (`23d06eb`).
- [x] **CP-06:** `/findings/[id]` Reconciliation, SHAP chart, Checklist & Audit Log created and committed (`93efe76`).
- [x] **CP-07:** `/assets`, `/residual`, and `/benchmark` pages created (committed in `58dfe33`).
- [x] **CP-08:** Switched fonts to offline `@fontsource/*` packages (`inter`, `space-grotesk`, `jetbrains-mono`), ignored `*.tsbuildinfo`, verified `npm run typecheck` and `npm run build` green (all 5 routes built cleanly).
