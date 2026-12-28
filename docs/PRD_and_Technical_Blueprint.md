# Product Requirements Document (PRD) & Technical Blueprint

## AI-Assisted Web Application Vulnerability Prioritization

| Field | Details |
| :--- | :--- |
| **Document Type** | Product Requirements Document (PRD) & Engineering Blueprint |
| **Version** | 1.0 (Academic & Implementation Baseline) |
| **Date** | 25 December 2026 |
| **Project Title** | AI-Assisted Web Application Vulnerability Prioritization |
| **Batch / Program** | Batch 4 — Cyber Security, Dept. of Advanced Computer Science Engineering (ACSE) |
| **Institution** | Vignan's Foundation for Science, Technology & Research University (Academic Year 2023–27) |
| **Project Guide** | Dr. Satyajeet Prakash |
| **Team Members** | V. Yaswanth (`231FA19009`), Ch. Bhargavi (`231FA19012`), G. Phanindra (`231FA19027`), Sk. Sameera (`231FA19075`) |
| **Evidence Base** | Literature Review & Case Study Report (`[1]`–`[22]`) and Screening Matrix (`v2`) |
| **Target Deliverable** | Reproducible research pipeline + benchmark suite + interactive triage web platform |

> [!NOTE]
> **Design Principle:** This blueprint converts the 7 evidence-to-design requirements from Chapter 4 of your Literature Review & Case Study Report into a buildable, defensible, student-budget system. Every modeling, labeling, and UI decision is deliberately aligned with your review’s anti-leakage, task-separation, and uncertainty rules so your implementation stands up to strict academic defense.

---

## 1. Executive Summary & Problem Statement

### 1.1 The Problem
Security and engineering teams managing web applications face far more vulnerabilities (CVEs and scanner findings) than they can patch inside a single remediation cycle. Existing triage practices break down in four documented ways:

1. **Conflicting, incomplete signals:** CVSS measures technical severity, EPSS predicts exploitation probability over a horizon `[12]`, CISA KEV tracks confirmed exploitation, and vendor priority labels use proprietary scales. Empirical evidence (`[5]`) shows these systems frequently disagree; no single score captures risk completely.
2. **Lack of web-application context:** Generic CVE prioritization frameworks (`[1]`, `[4]`) ignore deployment scope (e.g., on-premises vs. unaffected SaaS), internet exposure, authentication/user-interaction pathways (e.g., zero-click email viewing vs. click required), and data sensitivity (e.g., e-commerce payments, mail sessions, IT management planes).
3. **False precision & silent label gaps:** Treating non-membership in CISA KEV as "safe / unexploited" ignores incomplete observability (`[11]`), and attributing an active product intrusion to a single CVE when advisories explicitly leave attribution unresolved creates misleading alerts (SolarWinds Web Help Desk case).
4. **Patch-blind remediation tracking:** Existing scoring tools stop at outputting a rank. Real incidents show that applying a patch does **not** close residual risk when compromise may already have occurred (SharePoint *ToolShell*: machine-key rotation, web-shell removal, forensic check; Adobe Commerce: verifying hotfix deployment).

### 1.2 The Product
**VulnPrior-Web** *(working codename — rename as preferred)* is an **explainable, point-in-time, context-aware web application vulnerability prioritization platform and evaluation framework**.

It provides two tightly coupled halves:
1. **Research & Benchmarking Engine:** A leak-free, chronologically split evaluation pipeline that compares transparent rule baselines (`CVSS`, `EPSS`, `KEV-first`, Shimizu & Hashimoto `[1]`, Gupta & Mittal `[2]`) against calibrated tabular ML exploit-likelihood models on a clearly defined web-application CVE cohort.
2. **Operational Triage Application:** A web platform where analysts ingest vulnerabilities/assets (CVE lists or scanner JSON exports + local web-app asset metadata), inspect **separate, reconciled risk signals**, receive a **prioritized queue with auditable explanations and uncertainty tags**, and track **remediation completeness + post-patch residual-risk checklists**.

---

## 2. Project Objectives & Research Questions

### 2.1 Primary Objective
> To design, build, and rigorously evaluate an **explainable, point-in-time, context-aware prioritization system for web application vulnerabilities** that combines temporal threat intelligence, technical severity, calibrated machine-learning exploitation likelihood, and local web-app asset context — while explicitly surfacing signal conflicts, attribution uncertainty, and post-patch residual-risk actions — and to benchmark its ranking quality against transparent conventional baselines under strict chronological evaluation.

### 2.2 Specific Technical Objectives

| ID | Objective | Evidence Link | Measurable Target |
| :--- | :--- | :--- | :--- |
| **O1** | Build a **point-in-time data ingestion & snapshot store** separating disclosure, modification, PoC, advisory, first-known-exploitation, and KEV-entry timestamps. | `[10]`, Zimbra case | 100% of training/test feature queries enforce `feature_timestamp <= decision_date_t` with automated leakage unit tests. |
| **O2** | Construct and document a reproducible **web-application CVE cohort** (and optionally a general-CVE comparison cohort) with explicit inclusion rules. | Gap 1 (no reviewed study is web-app-specific) | Documented SQL/Python cohort filter covering multi-year historical CVEs + metadata dictionary. |
| **O3** | Implement and benchmark **transparent conventional baselines** (`CVSS-only`, `EPSS-only`, `KEV-first`, `[1]` chaining, `[2]` tiered heuristic) on a shared chronological test set. | `[1]`, `[2]`, `[4]`, Gap 6 | All baselines evaluated on identical test split, identical remediation budgets `K`, and identical label horizon `H`. |
| **O4** | Train and calibrate an **interpretable ML exploitation-likelihood model** (tabular gradient boosting + ablation vs. text features) predicting future KEV addition within horizon `H`. | `[7]`, `[8]`, `[11]`, `[12]` | Report `PR-AUC`, `Recall@1%/5%/10%`, `Precision@K`, `NDCG@K`, `Brier Score`, and 95% bootstrap CIs vs. every baseline. *(Claim improvement only if measured.)* |
| **O5** | Build a **separate, transparent Web-App Context & Policy Engine** incorporating exposure, deployment type, product scope, interaction pathway, data sensitivity, and signal-conflict reconciliation. | `[2]`, `[4]`, `[5]`, `[9]`, Cases 1–4 | Raw threat score, ML probability, and local context priority are stored and displayed **independently** with configurable policy weights. |
| **O6** | Explicitly encode **evidence/attribution uncertainty** and **post-patch residual-risk checklists** in the output schema and UI. | `[11]`, SharePoint, SolarWinds, Adobe | 3-tier exploitation attribution enum + automated residual-risk triggers mapped to CWE/impact/active-exploitation state. |
| **O7** | Deliver **auditable explanations** (SHAP + rule trace + optional grounded narrative rationale) and pass all 4 structured case-study scenario tests. | `[2]`, `[3]`, Cases 1–4, Rule 14 | 100% pass rate on the 4 case-study acceptance tests; 0 unsupported factual claims in template/grounded rationales. |

### 2.3 Research Questions (for Thesis & Defense)
- **RQ1 (Predictive Value):** Under strict chronological, point-in-time evaluation on web-application CVEs, does a calibrated tabular ML model outperform `CVSS-only`, `EPSS-only`, and rule-chaining baselines (`[1]`) at ranking vulnerabilities that enter CISA KEV within `H` days (e.g., `H = 90` or `180` days)?
- **RQ2 (Feature Attribution & Ablation):** Which feature groups (point-in-time EPSS & EPSS velocity, CVSS vector components, CWE/web-app class, vendor/product history, advisory/PoC flags, CVE text embeddings) contribute measurable ranking lift versus noise?
- **RQ3 (Context & Uncertainty Impact):** How does separating local web-app asset context (exposure, deployment scope, data sensitivity, interaction pathway) from global threat scores alter top-`K` remediation queues compared to global-only scores?
- **RQ4 (Operational Completeness):** Can an explicit residual-risk and attribution-uncertainty layer reliably handle real-world edge cases (post-patch compromise, multi-CVE attribution ambiguity, view-triggered impact) without overclaiming certainty?

---

## 3. Scope Definition & Success Criteria

### 3.1 In-Scope (What We Will Build)
- **Offline ML & Benchmark Pipeline:** Public CVE/EPSS/KEV/CWE ingestion, point-in-time snapshot builder, web-app cohort filter, chronological split generator, 6 baseline implementations, calibrated ML models + ablations, evaluation report generator (tables + PR/calibration/lift plots).
- **Web-App Context & Policy Engine:** Asset inventory model, product-scope matching (e.g., on-prem vs. SaaS, version range), deterministic policy scoring layer, signal-conflict detector, 3-state attribution-uncertainty tagging.
- **Remediation & Residual-Risk Module:** State machine tracking `Detected → Triaged → Patch Pending → Patched (Unverified) → Residual Checks Pending → Closed`, with actionable checklists (e.g., hotfix verification, key rotation, web-shell/IOC hunt, session invalidation).
- **Explainability Layer:** Exact SHAP feature contributions for ML predictions + deterministic rule/evidence trace. *Optional P2:* strictly downstream local-LLM summary constrained to verified JSON facts (cannot alter scores or ranks).
- **Full-Stack Web Platform:** REST API (FastAPI) + interactive dashboard (React/Next.js + TypeScript) allowing asset entry, CVE/JSON upload (including optional OWASP ZAP / Trivy JSON mapper), prioritized queue inspection, conflict/uncertainty filters, residual-risk checklist updates, and a built-in **Benchmark Lab** view displaying experiment results.
- **Case-Study Scenario Harness:** Automated tests encoding the 4 documented incidents (SharePoint ToolShell, SolarWinds WHD, Zimbra, Adobe Commerce) as structured validation scenarios.

### 3.2 Out-of-Scope (Explicit Boundaries)
- **Not a vulnerability scanner / SAST tool:** Does not discover new zero-days or analyze raw source code at function level (unlike `[6]` FVulPri or `R19` IVIB). It consumes known CVEs and scanner outputs.
- **Not autonomous patching:** Does not SSH into servers or apply patches automatically.
- **Not an LLM-as-ranker:** LLMs must **never** compute priority scores or replace statistical/policy ranking (`R18` caution + Rule 14).
- **Not claiming KEV = complete ground truth:** Every report, UI tooltip, and paper table explicitly states that KEV is an *observed, incomplete proxy* (positive-unlabeled risk, `[11]`).
- **Not claiming the 4 case studies are a statistical benchmark:** They validate schema expressiveness, edge cases, and policy logic only.
- **No paid threat-intel dependencies:** 100% free, public data sources and open-source software.

### 3.3 Academic & Engineering Definition of Done
1. Zero data-leakage test failures across all chronological splits (verified via `pytest`).
2. Reproducible end-to-end run from raw ingestion → trained model → benchmark metrics table via a single CLI command (`make pipeline` or `python -m src.cli run-all`).
3. Every baseline and ML model evaluated on the **exact same test cohort**, with bootstrap 95% confidence intervals and honest reporting even where a simple baseline ties or beats a complex model.
4. Working web UI running locally via Docker Compose (or two simple dev commands) demonstrating all P0 flows live during the project viva.
5. Complete mapping between Thesis/Report figures and generated `experiments/` artifacts.

---

## 4. Users, Personas & Workflows

### 4.1 Personas
- **Primary — Web AppSec / SOC Analyst:** Triages weekly vulnerability backlogs across internet-facing and internal web apps. Needs fast, defensible top-`K` lists, conflict flags, clear "why is this #1?", and post-patch verification checklists.
- **Secondary — DevSecOps / Engineering Manager:** Tracks remediation completion, SLA status, and residual risk across services without drowning in raw CVSS dumps.
- **Secondary — Academic Evaluator / Project Guide:** Reviews scientific rigor — baseline fairness, temporal splits, label honesty, ablations, and reproducibility.

### 4.2 Operational Triage Workflow (Runtime System)

```mermaid
flowchart LR
    A["Input Findings\n(CVE list / ZAP / Trivy JSON)"] --> B["Scope & Asset Matcher\n(Product, Version, On-Prem vs SaaS)"]
    T["Threat Intel Sync\n(NVD, CISA KEV, FIRST EPSS, CWE)"] --> C["Signal Store\n(Timestamped Raw Signals)"]
    B --> D["Dual-Track Scoring Engine"]
    C --> D
    D --> E["Track 1: ML Exploit Likelihood\nP(KEV in H days) + SHAP"]
    D --> F["Track 2: Policy & Context Layer\nExposure, Auth, Interaction, Data"]
    E --> G["Conflict & Uncertainty Engine\n(Disagreement Flags + 3-State Attribution)"]
    F --> G
    G --> H["Prioritized Queue + Evidence Trace\n(+ Optional Grounded Narrative)"]
    H --> I["Remediation & Residual-Risk State\n(Patch Verify, Key Rotate, IOC Hunt)"]
    I --> J["Audit Log & Feedback History"]
```

### 4.3 Research & Anti-Leakage ML Workflow (Offline Benchmark)

```mermaid
flowchart TD
    A["Historical Raw Archives\n(NVD JSON, KEV Catalog, EPSS Daily Snapshots, PoC Dates)"] --> B["Point-in-Time Snapshot Builder\n(Strict as_of_date = t filter)"]
    B --> C["Web-App Cohort Filter\n(Reproducible CWE + CPE/Keyword Rule)"]
    C --> D["Label Constructor\n(y = 1 if KEV added in (t, t+H], else 0 [Unlabeled])"]
    D --> E["Chronological Split\n(Train -> Val -> Held-Out Future Test)"]
    E --> F["Baselines B0–B6\n(CVSS, EPSS, KEV, Ref [1], Ref [2])"]
    E --> G["ML Models & Ablations M1–M4\n(LightGBM / CatBoost / XGBoost + Calib)"]
    F --> H["Unified Evaluator\n(PR-AUC, Recall@K, NDCG@K, Brier, 95% CI)"]
    G --> H
    H --> I["Scenario Tests\n(SharePoint, SolarWinds, Zimbra, Adobe)"]
    I --> J["Artifact Registry & Thesis Tables\n(metrics.json, plots, model card)"]
```

---

## 5. System Architecture

### 5.1 Layered Architecture Diagram

```mermaid
flowchart TB
    subgraph UI["Presentation Layer (Web Dashboard)"]
        U1["Triage Queue & Filters"]
        U2["Finding Detail & Signal Reconciliation"]
        U3["Asset Registry & Web-App Context"]
        U4["Residual-Risk Checklist & Status Board"]
        U5["Benchmark & Evaluation Lab"]
    end

    subgraph API["Service Layer (FastAPI)"]
        A1["Findings & Triage Router"]
        A2["Assets & Context Router"]
        A3["Ingestion & Sync Trigger"]
        A4["Remediation & Audit Router"]
        A5["Metrics & Experiments Router"]
    end

    subgraph CORE["Domain & Intelligence Engine (Python)"]
        E1["Ingestion & Normalizer\n(NVD, KEV, EPSS, Scanner JSON)"]
        E2["Point-in-Time Feature Builder\n(as_of_t enforcement)"]
        E3["ML Exploit Predictor\n(Calibrated GBDT + SHAP)"]
        E4["Context & Policy Ranker\n(Deterministic, Configurable)"]
        E5["Conflict & Uncertainty Detector"]
        E6["Residual-Risk Rule Engine"]
        E7["Optional Grounded Explainer\n(Template default / Optional Ollama)"]
    end

    subgraph DATA["Persistence & Artifacts"]
        D1["SQLite / PostgreSQL\n(Assets, Findings, Signals, States, Audit)"]
        D2["Parquet / DuckDB Store\n(Historical Time-Series Snapshots)"]
        D3["Experiment Registry\n(models/, metrics.json, plots/)"]
    end

    UI <-->|"REST JSON (OpenAPI)"| API
    API <--> CORE
    CORE <--> DATA
```

### 5.2 Core Architectural Rule: Strict Signal Separation
Never collapse heterogeneous signals into one unexplained black-box number. Every prioritized finding **must** persist and expose 5 distinct objects:

1. **Raw Threat Signals:** `cvss_score`, `cvss_vector`, `epss_score`, `epss_percentile`, `kev_listed`, `vendor_priority`, `poc_available` (each with `source` and `observed_at` timestamp).
2. **ML Exploitation Likelihood (`ml_score`):** Calibrated probability `P(KEV entry within H days | features as of t)` — **not** contaminated by local asset criticality.
3. **Local Web-App Context Score & Final Priority Tier (`policy_tier`, `priority_score`):** Deterministic combination of confirmed exploitation, `ml_score`, CVSS technical impact, and asset context (`exposure`, `deployment_type`, `data_sensitivity`, `interaction_pathway`, `management_plane_flag`).
4. **Uncertainty & Conflict Metadata:** `attribution_status`, `signal_conflicts[]`, `data_completeness_score`, `label_proxy_warning`.
5. **Remediation & Residual-Risk State:** `remediation_status`, `patch_verified`, `residual_risk_flag`, `checklist_items[]`.

This separation makes the system **auditable** (analysts see *why* something moved up), **defensible** (ML evaluation isn't rigged by hand-coded asset weights), and **extensible** (organizations can tune policy weights without retraining ML models).

---

## 6. Data Sources, Point-in-Time Contract & Labeling

### 6.1 Free Public Data Sources

| Source | Data Provided | Format / Access | Role |
| :--- | :--- | :--- | :--- |
| **NVD API 2.0** (NIST) | CVE descriptions, CVSS v3.1/v4.0 vectors, CWE IDs, CPE product matches, `published` / `lastModified` | Free REST API / JSON feeds | Core CVE metadata & technical features |
| **CISA KEV Catalog** | Confirmed exploited CVEs, `dateAdded`, `dueDate`, vendor/product, ransomware-use flag | Free public JSON feed | Primary positive exploitation signal & ML target label |
| **FIRST EPSS** | Daily exploit probability & percentile per CVE (historical archives available via CSV/API) | Free API + archived daily CSVs | Temporal threat-intel feature & baseline (`B2`) |
| **MITRE CWE Catalog** | Weakness taxonomy (e.g., CWE-79 XSS, CWE-89 SQLi, CWE-502 Deserialization, CWE-94/1336 SSTI) | Free XML/CSV | Web-app scoping & residual-risk rule triggers |
| **GitHub Advisory DB (GHSA) / Exploit-DB** *(P1)* | Earliest public advisory / public PoC timestamp (`poc_published_at`) | Free API / CSV | Early-warning signal (strictly timestamp-gated) |
| **Local Web-App Asset Registry** | Synthetic or org-provided asset inventory (deployment, exposure, data class, version) | JSON / CSV / UI Form | Local context features (`exposure`, `data_sensitivity`) |
| **Optional Scanner Importers** *(P1)* | OWASP ZAP / Trivy / Nuclei JSON reports | Local JSON upload | Realistic operational demo flow |

### 6.2 Point-in-Time Timestamp Contract (Anti-Leakage)
Every record stores distinct, non-interchangeable timestamps (directly honoring Zimbra & ThreatLens `[10]`):

| Timestamp Field | Meaning | Allowed as Feature at Decision Date `t`? |
| :--- | :--- | :--- |
| `published_date` | Public CVE disclosure date | Only if `<= t` |
| `nvd_modified_date` | Latest NVD enrichment date | **Caution:** Do NOT use final post-`t` CVSS/CPE revisions if unavailable at `t`; log revision snapshot if available |
| `first_known_exploitation_date` | Earliest reported exploitation (from official advisory) | Only if publicly reported `<= t` |
| `advisory_date` | Vendor/agency public advisory release | Only if `<= t` |
| `public_poc_date` | Earliest public PoC/Exploit-DB timestamp | Only if `<= t` |
| `epss_snapshot_date` | Date of historical EPSS score | **Must** match `<= t` (ideally exact `t` or latest prior day) |
| `kev_date_added` | Date CISA added CVE to KEV | Feature **only** if `<= t` (triage mode); **Target label** if in `(t, t + H]` (ML benchmark mode) |

> [!IMPORTANT]
> **Hard Leakage Rule:** Any automated test that feeds a feature row whose `source_timestamp > decision_date_t` into the training or evaluation pipeline **must raise an assertion error and fail the build**. Also document clearly where NVD lacks true historical CVSS revisions as a known dataset limitation (instead of hiding it).

### 6.3 Reproducible Web-App Cohort Filter
Because none of the 12 reviewed core studies is confirmed web-app-specific, define the **Web-App CVE Cohort** transparently using a documented, rule-based union:
1. **Weakness Match (CWE):** Web-dominant CWE list (e.g., SQLi `CWE-89`, XSS `CWE-79`, Deserialization `CWE-502`, Auth Bypass `CWE-287/306`, SSRF `CWE-918`, Path Traversal `CWE-22`, Command/Code/Template Injection `CWE-77/78/94/1336`, CSRF `CWE-352`, XXE `CWE-611`, File Upload `CWE-434`, Broken Access Control `CWE-862/863/639`, Session Fixation `CWE-384`).
2. **Product/Stack Match (CPE / Text):** Known web servers, frameworks, CMS, e-commerce, webmail, portals, and web APIs (e.g., Apache, Nginx, Tomcat, IIS, WordPress, Magento/Adobe Commerce, SharePoint Server, Zimbra, Jenkins, Confluence, Jira, Spring, Django, Node/Express, PHP, GraphQL, etc.), *excluding* strictly local OS/kernel/driver/hardware-only CVEs unless exposed via web interface.
3. **Sensitivity Check:** Run evaluation on **both** the **Web-App Cohort** (primary) and the **Full General CVE Cohort** (secondary comparison) so examiners can verify results are not cherry-picked.

### 6.4 Label Definition & Uncertainty Enum
- **ML Benchmark Target (offline):**
  - `y = 1` if CVE is added to CISA KEV within `(t, t + H]` (default primary horizon **`H = 180` days**; sensitivity check at **`H = 90` days** and **`H = 30` days**).
  - `y = 0` otherwise — **always labeled `"no_kev_observed_in_horizon"`**, never `"not_exploited"`, to respect positive-unlabeled incompleteness (`[11]`).
  - *Censoring rule:* Exclude CVEs from evaluation at decision date `t` if `t + H > data_cutoff_date` (cannot observe full horizon yet).
  - *Already-KEV rule:* CVEs with `kev_date_added <= t` are handled immediately by the **Confirmed Exploitation Tier** in the operational ranker and excluded from the *predicting future KEV entry* ML benchmark so the model doesn't trivially memorize already-listed KEV entries.
- **Operational Attribution Uncertainty Enum (runtime):**
  - `CONFIRMED_CVE_EXPLOITED` — CVE is in CISA KEV or vendor advisory explicitly confirms active in-the-wild exploitation of *this CVE* (e.g., Adobe `CVE-2026-75650`).
  - `PRODUCT_EXPLOITED_CVE_UNCERTAIN` — Official advisory confirms active exploitation of the *product/instance*, but initial-access CVE attribution is unresolved among multiple candidates (e.g., SolarWinds WHD `CVE-2025-40551` / `-40536` / `-26399`).
  - `NO_CONFIRMED_EXPLOITATION_EVIDENCE` — No confirmed exploitation record as of `t` (may still be exploited silently; not proof of safety).

---

## 7. Feature Schema, Hybrid Scoring & Residual-Risk Rules

### 7.1 Complete Feature Schema

| Group | Feature Name | Type | `as_of_t` Safe? | Literature / Case Source |
| :--- | :--- | :--- | :--- | :--- |
| **Technical (NVD)** | `cvss_base_score`, `attack_vector`, `attack_complexity`, `privileges_required`, `user_interaction`, `scope`, `conf_impact`, `integ_impact`, `avail_impact` | Numeric / Cat | Snapshot caveat noted | `[1]`, `[2]`, `[5]`, `[9]` |
| **Technical (Derived)** | `is_unauth_network_rce`, `cwe_category`, `cpe_vendor_count`, `days_since_published`, `interaction_subtype` (`none` / `passive_view` / `active_click` / `local`) | Bool / Cat / Int | Yes | Case 3 (Zimbra view-triggered), Case 4 |
| **Temporal Threat** | `epss_at_t`, `epss_percentile_at_t`, `epss_delta_7d`, `epss_delta_30d`, `epss_max_to_t` | Float | Yes (daily snapshots) | `[1]`, `[2]`, `[10]`, `[12]` |
| **Exploit / Advisory** | `public_poc_exists_at_t`, `days_since_poc`, `vendor_exploit_confirmed_flag`, `vendor_priority_raw` (kept separate!), `kev_listed_at_t` | Bool / Int / Cat | Yes | `[10]`, Case 4 (Adobe) |
| **Relational (Optional P1)** | `vendor_hist_kev_rate_to_t`, `product_hist_kev_rate_to_t` (computed strictly from `< t`!) | Float | Yes (strictly `< t`) | `[7]`, `R17` (lightweight alternative to GNN) |
| **Text (Ablation Only)** | `desc_tfidf_svd` or `sentence_embedding` (from CVE description at `t`) | Vector | Yes | `[6]`, `[8]`, `R18` (ablate to test value) |
| **Local Asset Context** *(Policy Layer Only)* | `asset_internet_exposed`, `deployment_type` (`on_prem` / `self_hosted` / `saas_managed`), `product_scope_match` (`affected` / `unaffected` / `unknown`), `data_sensitivity` (`low`/`med`/`high`/`critical`), `is_management_plane`, `auth_surface`, `asset_criticality` (`1–5`), `compensating_controls` | Bool / Cat / Int | Runtime input | `[2]`, `[4]`, `[9]`, Cases 1–4 |
| **Remediation State** *(Tracker Layer)* | `patch_available`, `hotfix_applied`, `patch_verified`, `suspected_compromise_flag`, `exposure_window_days` | Bool / Int | Runtime input | Cases 1, 3, 4 |

### 7.2 Two-Layer Prioritization Policy (Transparent & Configurable)

**Layer A — Global ML Exploit-Likelihood Estimator (for unconfirmed CVEs):**
- Primary candidate: **LightGBM** (plus **CatBoost** and **XGBoost** comparison) with isotonic or Platt probability calibration fitted on the **validation set only**.
- Outputs `ml_prob_kev_H ∈ [0, 1]` and per-prediction **SHAP top-5 positive & negative contributors**.

**Layer B — Deterministic Context-Aware Priority Tiering (Operational Queue):**
First, evaluate **scope gating**:
- If `product_scope_match == "unaffected"` (e.g., SharePoint Online vs. on-premises SharePoint Server) → mark **`NOT_APPLICABLE / VERIFIED_OUT_OF_SCOPE`** (suppress from urgent queue, keep in audit log).

Otherwise, assign **Priority Tier (`P0`–`P3`)** and **within-tier ranking score** using transparent policy rules (weights stored in `configs/policy.yaml`, never hidden in code):

| Tier | Trigger Condition | Operational SLA Guidance |
| :--- | :--- | :--- |
| **P0 — Emergency** | (`CONFIRMED_CVE_EXPLOITED` OR `PRODUCT_EXPLOITED_CVE_UNCERTAIN` with exposure) AND `asset_internet_exposed == True` (or `is_management_plane == True` / `critical` data) | Immediate triage, isolate/mitigate, hotfix + compromise assessment |
| **P1 — Urgent** | Confirmed/product exploitation (internal/non-exposed) **OR** (`ml_prob_kev_H >= τ_high` AND exposed/high-impact) **OR** (`is_unauth_network_rce` AND `cvss >= 9.0` AND exposed) | Priority remediation cycle (24–72 hrs) |
| **P2 — Scheduled High** | Elevated `ml_prob_kev_H` (`τ_med ≤ p < τ_high`), high CVSS with compensating controls, or passive-view/session-hijack flaw on sensitive data (`Zimbra`-like) | Standard sprint patch cycle (7–14 days) |
| **P3 — Backlog / Monitor** | Low `ml_prob_kev_H`, no exploitation evidence, low exposure/sensitivity | Regular maintenance + continuous EPSS/KEV re-monitoring |

*(Thresholds `τ_high`, `τ_med` are chosen on the **validation set** to match explicit analyst capacity budgets, e.g., top 1% / top 5%, and never tuned on the test set.)*

**Within-tier continuous ordering score** (normalized `[0, 100]`, configurable in YAML):
`within_tier_score = w_threat * threat_norm + w_cvss * cvss_norm + w_exposure * exposure_factor + w_data * data_sensitivity_norm + w_interaction * interaction_risk_norm + w_mgmt * mgmt_plane_bonus + w_age * exposure_window_factor`

### 7.3 Signal-Conflict Detection Rules (Transparent Reconciliation)
Flags stored in `signal_conflicts[]` and shown as badges in the UI:
- `HIGH_CVSS_LOW_EPSS`: `cvss >= 9.0` AND `epss_at_t < 0.05` (high theoretical severity, low observed exploit signal).
- `LOWER_CVSS_ACTIVE_EXPLOIT`: `cvss < 7.0` AND (`kev_listed` OR `vendor_exploit_confirmed`) (e.g., chain component like `CVE-2025-53771`, CVSS 6.3).
- `CVSS_EPSS_DISAGREE_TREND`: Rapid EPSS spike (`epss_delta_30d >= 0.15`) even if CVSS/NVD metadata hasn't changed.
- `VENDOR_PRIORITY_MISMATCH`: Vendor marks priority-1/critical while CVSS/EPSS lags (kept separate, never averaged).
- `ATTRIBUTION_AMBIGUOUS`: `attribution_status == PRODUCT_EXPLOITED_CVE_UNCERTAIN`.
- `UNCONFIRMED_IMPACT_VIEW_TRIGGERED`: `user_interaction` flagged as passive/view-triggered (highlights risk that standard "UI:R" alone understates, as in Zimbra).

### 7.4 Post-Patch Residual-Risk Rule Engine
Because *"patching alone may not clear residual risk"* (SharePoint, Zimbra, Adobe), transitioning a finding to `Patched` **does not** automatically close it if any trigger matches:

| Rule Trigger | Mandatory Residual-Risk Checklist Generated | Case Grounding |
| :--- | :--- | :--- |
| Active exploitation (`CONFIRMED` or `PRODUCT_EXPLOITED`) + `RCE / Deserialization / Template Injection` + `internet_exposed` | 1. Verify exact hotfix/build version installed<br>2. Scan for web shells & unauthorized files<br>3. Rotate secrets / machine keys / signing keys<br>4. Invalidate active sessions/tokens<br>5. Review logs over `exposure_window_days` for IOCs | SharePoint ToolShell, Adobe Commerce |
| `PRODUCT_EXPLOITED_CVE_UNCERTAIN` | 1. Patch **all** related candidate CVEs on the product<br>2. Audit lateral-movement / identity-access logs<br>3. Keep incident flag open until forensic review sign-off | SolarWinds Web Help Desk |
| Session compromise / email / auth data + long campaign (`exposure_window_days >= 30`) | 1. Check IOCs across campaign window<br>2. Force session revocation / credential resets for exposed users<br>3. Verify affected client/version variant (e.g., Classic vs. Modern web UI) | Zimbra Collaboration Suite |
| Vendor hotfix exists (`patch_available == True`) | 1. Confirm deployed artifact hash/version post-rollout<br>2. Confirm external re-scan or service restart completed | Adobe Commerce (`APSB26-146`) |

### 7.5 Optional Grounded Explanation Layer (Strictly Post-Ranking)
- **Default (P0 — Guaranteed Deterministic):** Structured template assembling verified DB fields, SHAP top contributors, conflict badges, attribution caveat, and exact source advisory URLs + dates. **Zero hallucination risk.**
- **Optional (P2 — Toggleable Enhancement):** Local LLM (e.g., Ollama `llama3.2` or `qwen2.5` 3B/7B) prompted **only** with the pre-computed JSON evidence object to polish an executive summary.
  - Hard guardrails: (1) Cannot alter tier/score; (2) Regex/schema post-check verifies every CVE ID, CVSS score, date, and attribution phrase matches input JSON exactly; (3) Falls back to deterministic template on any mismatch or timeout.

---

## 8. Academic Evaluation & Benchmarking Protocol

This section ensures your project **earns** its claims instead of asserting them.

### 8.1 Chronological Splitting Strategy
- Use **multiple rolling decision dates** (e.g., quarterly or monthly snapshots across **2022–2026**) — confirm exact historical EPSS/NVD availability during Phase 1!
- Example split (adjust once exact EPSS archive start date is verified — FIRST EPSS historical archive dates back to April 2021):
  - **Train:** Snapshots from `2022-01` through `2024-06` (labels fully matured before val start where possible, or purge overlapping horizon rows to prevent label leakage!)
  - **Validation:** Snapshots from `2024-07` through `2024-12` (hyperparameter tuning, calibration, threshold `τ` selection)
  - **Held-Out Future Test:** Snapshots from `2025-01` through `2025-10` *(for `H = 180` days, ensuring all labels mature prior to your `2026-10` cutoff!)* — adjust cutoffs automatically in code via `data_cutoff_date - H`.
- **Anti-leakage check:** Purge any training row whose label window `(t, t+H]` overlaps the validation/test decision dates, and verify zero CVE duplication across splits where evaluating *newly disclosed CVE* generalization.

### 8.2 Mandatory Baseline Suite (Shared Test Set & Budget)

| ID | Baseline | Implementation | Reference |
| :--- | :--- | :--- | :--- |
| **B0** | Random / Disclosure-Order | Lower-bound sanity baseline | Standard |
| **B1** | CVSS-Only | Sort by `cvss_base_score` descending | Industry default |
| **B2** | EPSS-Only | Sort by point-in-time `epss_at_t` descending | `[12]` Jacobs et al. |
| **B3** | KEV-First + CVSS | KEV first (when evaluating operational stream); else CVSS tie-break | Standard |
| **B4** | Vulnerability Mgmt. Chaining | Two-stage rule: `KEV or EPSS >= 0.088`, then `CVSS >= 7.0` *(report both as-published & val-tuned threshold)* | `[1]` Shimizu & Hashimoto |
| **B5** | KEV-Aware Tiered Heuristic | Tiered KEV + daily EPSS + CVSS impact + context weight | `[2]` Gupta & Mittal |
| **B6** | Linear Weighted Composite | Normalized weighted sum of CVSS + EPSS + criticality *(optional comparison)* | `[4]` VulnScore-inspired |

### 8.3 Model & Ablation Matrix
- **M1:** Tabular GBDT (`LightGBM` / `XGBoost` / `CatBoost`) — NVD/CVSS/CWE static features only.
- **M2:** M1 + Point-in-Time Temporal Threat Features (`EPSS`, deltas, `PoC`, advisory timing).
- **M3:** M2 + Historical Vendor/Product KEV Rate (`< t` only) *(lightweight relational proxy)*.
- **M4:** M3 + Text Features (`TF-IDF/SVD` or MiniLM sentence embeddings) — *keep only if validation `PR-AUC` / `Recall@K` improves.*
- **M5:** Calibrated Ensemble (Platt/Isotonic calibration on best validation model).

### 8.4 Metrics (Strictly Separated by Task)

| Task | Primary Metrics | Secondary / Diagnostic Metrics |
| :--- | :--- | :--- |
| **Exploit Probability (Imbalanced)** | **PR-AUC** (Average Precision) | ROC-AUC *(diagnostic only — optimistic under severe imbalance!)*, Lift vs. base rate |
| **Probability Calibration** | **Brier Score** | Expected Calibration Error (ECE) + Reliability Diagram |
| **Top-`K` Remediation Ranking** | **Recall@1%**, **Recall@5%**, **Recall@K** (`K=20, 50, 100`), **NDCG@K** | Precision@K, Effort/Workload Reduction at 80% / 90% Recall |
| **Statistical Reliability** | **95% Bootstrap Confidence Intervals** (1,000 resamples) | Paired bootstrap test vs. best baseline (`B2` / `B4`) |
| **Explanation & Rationale** *(Separate!)* | **Factual Consistency Rate** (automated JSON↔text match, target 100%) | Optional rubric check with 3–5 evaluators (clarity, actionability) — never conflated with ranking accuracy |

### 8.5 Structured Case-Study Scenario Test Suite (`pytest`)
Each of the 4 documented incidents becomes an executable scenario assertion verifying schema, policy, uncertainty, and residual-risk behavior:

| Scenario | Simulated Input | Required Pass Assertions |
| :--- | :--- | :--- |
| **CS1: SharePoint ToolShell** | Two assets: (a) On-prem SharePoint 2019 internet-exposed, (b) SharePoint Online SaaS. CVEs `CVE-2025-53770` (9.8) & `-53771` (6.3, active). | (a) Ranked `P0`; (b) Marked `NOT_APPLICABLE / OUT_OF_SCOPE`; `-53771` triggers `LOWER_CVSS_ACTIVE_EXPLOIT`; patching alone keeps `residual_risk_flag = True` with machine-key rotation + web-shell checklist. |
| **CS2: SolarWinds WHD** | Exposed IT help desk instance vulnerable to `CVE-2025-40551`, `-40536`, `-26399` with ambiguous advisory attribution. | `attribution_status == PRODUCT_EXPLOITED_CVE_UNCERTAIN` preserved; no explanation claims one exact CVE as initial access; checklist includes patching **all** related CVEs + lateral-movement audit. |
| **CS3: Zimbra Classic Web** | Vulnerable Classic Web Client asset; `CVE-2025-66376` with view-triggered interaction, active since Jul 2025, reported Jul 2026. | `first_known_exploitation_date` stored separately from `advisory_date` & `kev_date_added`; `interaction_subtype == passive_view` flagged; sensitive mailbox context elevates priority; long-campaign IOC + session reset checklist emitted. |
| **CS4: Adobe Commerce** | Internet-facing e-commerce asset; `CVE-2026-75650` (CVSS 10.0, unauth, no UI, vendor Priority-1 hotfix, KEV). | Ranked `P0`; `vendor_priority_raw` stored separately from CVSS; advisory publication ≠ patch verified; requires explicit hotfix-applied verification to close. |

---

## 9. Product Requirements (Functional & Non-Functional)

### 9.1 Functional Requirements

| ID | Priority | Requirement | Acceptance Criteria |
| :--- | :--- | :--- | :--- |
| **FR-01** | **P0** | Threat-Intel Sync (NVD, CISA KEV, FIRST EPSS, CWE) | CLI + API job downloads, normalizes, deduplicates, and stores timestamped records; logs failures/rate-limits gracefully; works offline from cached snapshots for demos. |
| **FR-02** | **P0** | Point-in-Time Snapshot Builder | Queries any historical decision date `t` returning only features valid `<= t`; fails loudly on future timestamp violations. |
| **FR-03** | **P0** | Asset & Web-App Context Registry | CRUD for web-app assets including `product`, `version`, `deployment_type`, `internet_exposed`, `data_sensitivity`, `is_management_plane`, `criticality`, `compensating_controls`. |
| **FR-04** | **P0** | Finding Ingestion (Manual CVE / CSV / JSON) | Upload CVE lists or map findings to assets; handles unknown/unaffected products without crashing. |
| **FR-05** | **P0** | Product-Scope Verification Gate | Distinguishes `affected`, `unaffected` (e.g., SaaS vs. on-prem), and `unknown` scope before urgent ranking. |
| **FR-06** | **P0** | Dual-Track Scoring (ML + Context Policy) | Stores and returns raw signals, calibrated `ml_prob_kev_H`, `policy_tier`, and `within_tier_score` as separate fields; policy weights reload from YAML. |
| **FR-07** | **P0** | Signal-Conflict & Disagreement Badges | Automatically detects and surfaces all 6 conflict types defined in §7.3. |
| **FR-08** | **P0** | Attribution-Uncertainty Tagging | Enforces the 3-state enum from §6.4 across DB, API, UI, and explanations. |
| **FR-09** | **P0** | Explainable Evidence Trace + SHAP | Displays top-5 SHAP contributors for ML score + human-readable policy rule trace + source advisory timestamps/links. |
| **FR-10** | **P0** | Remediation & Residual-Risk State Machine | Tracks finding lifecycle; blocks silent closure to `Closed` when mandatory residual-risk checklist items remain unchecked (unless overridden with logged analyst justification). |
| **FR-11** | **P0** | Reproducible Benchmark Runner | Single command runs `B0–B6` + `M1–M5` on chronological split, outputting `metrics.json`, Markdown/LaTeX tables, and PR/calibration/NDCG plots. |
| **FR-12** | **P0** | Interactive Web Dashboard | Screens specified in §9.3 with filter/search/sort by tier, asset, conflict flag, uncertainty, and remediation status. |
| **FR-13** | **P1** | Scanner JSON Importer | Parsers for OWASP ZAP and/or Trivy JSON outputs extracting CVE/CWE/target URL/component into findings. |
| **FR-14** | **P1** | What-If Policy Sensitivity View | UI slider to tweak `w_exposure`, `w_data`, `w_threat` and preview queue rank changes in real time (without touching ML scores). |
| **FR-15** | **P1** | Report Export (CSV / PDF / JSON) | Export filtered remediation queue + checklists + audit timestamps for stakeholders. |
| **FR-16** | **P2** | Optional Local-LLM Narrative Polisher | Toggleable Ollama integration with strict JSON-citation verifier and deterministic template fallback. |

### 9.2 Non-Functional Requirements

| ID | Category | Requirement |
| :--- | :--- | :--- |
| **NFR-01** | **Reproducibility** | Fixed random seeds, pinned `requirements.txt` / `uv.lock`, versioned config YAMLs, and deterministic snapshot hashes stored with every experiment run. |
| **NFR-02** | **Anti-Leakage Integrity** | Automated unit tests validate chronological ordering, purged horizon overlaps, and `feature_ts <= t`. |
| **NFR-03** | **Performance** | API triage scoring latency `< 200 ms` per finding (`< 3 s` for batch of 1,000 findings on a standard laptop); UI table pagination/filtering `< 500 ms`. |
| **NFR-04** | **Offline Demo Resilience** | Core platform and pre-loaded benchmark + 4 case-study scenarios run fully offline via local SQLite/Parquet fixtures (safe against viva Wi-Fi outages!). |
| **NFR-05** | **Security & Input Hygiene** | Parameterized SQL (ORM), strict Pydantic schema validation, safe CSV/JSON parsing (size limits, no `eval`/unsafe deserialization), no hardcoded API keys (`.env.example`), CORS locked to local origin. |
| **NFR-06** | **Auditability** | Every tier change, residual-risk checkoff, or analyst override writes an immutable audit entry (`actor`, `timestamp`, `old_value`, `new_value`, `reason`). |
| **NFR-07** | **Cost & Portability** | `$0` cloud spend required; runs on Windows/Linux/macOS with 8–16 GB RAM and no mandatory GPU. |
| **NFR-08** | **Testability** | `>= 80%` unit test coverage on core feature, leakage, policy, conflict, and residual-risk modules. |
| **NFR-09** | **Honesty in UX** | Persistent subtle disclaimer badge on ML probability scores: *"Predicted probability of KEV entry in H days — KEV is an incomplete proxy for exploitation."* |

### 9.3 Dashboard Screens Specification
1. **Executive Overview & Triage Queue:** KPI cards (`P0 Emergency`, `Active Exploited`, `Attribution Uncertain`, `Residual Checks Pending`), filterable/sortable priority table with color-coded Tier, separate `CVSS` / `EPSS` / `ML P(KEV)` / `KEV` columns, Conflict badges, and Asset Exposure chips.
2. **Finding Detail & Reconciliation Drawer:** Side-by-side raw signal cards with timestamps, Signal Conflict callout box, Attribution Uncertainty banner, SHAP bar chart (waterfall/horizontal), deterministic rule trace, advisory URLs, and interactive **Residual-Risk Checklist** with status transition buttons.
3. **Asset Registry & Scope Manager:** Table + form to add/edit web apps (exposure, deployment type, data sensitivity, management plane, version, compensating controls) and upload CVE/scanner JSON.
4. **Residual-Risk & Remediation Board:** Filter view focused on `Patched (Unverified)` and `Residual Checks Pending` findings so teams never assume *"patch sent = risk gone"*.
5. **Benchmark & Evaluation Lab:** Displays latest offline experiment results directly from `metrics.json` — Baseline vs. ML comparison table with 95% CIs, PR curves, Calibration curves, Recall@`K` curves, ablation summary, and Case-Study Scenario test pass/fail status.

### 9.4 Representative REST API Endpoints & Sample Payload

| Method & Path | Purpose |
| :--- | :--- |
| `POST /api/v1/sync` | Trigger threat-intel sync (`nvd`, `kev`, `epss`, `cwe`) or load cached fixture |
| `GET/POST/PUT /api/v1/assets` | Manage web-app assets and context attributes |
| `POST /api/v1/findings/ingest` | Ingest CVEs / CSV / optional ZAP or Trivy JSON and score them |
| `GET /api/v1/findings?tier=&asset_id=&conflict=&uncertainty=&status=` | Query prioritized findings queue with pagination |
| `GET /api/v1/findings/{id}` | Full detail: raw signals, ML + SHAP, policy trace, conflicts, checklist, audit log |
| `PATCH /api/v1/findings/{id}/remediation` | Transition status / check off residual-risk items (enforces guardrails + audit log) |
| `POST /api/v1/policy/simulate` | What-if re-ranking with alternate YAML weights (read-only) |
| `GET /api/v1/experiments/latest` | Serve benchmark tables, curve data, and scenario-test outcomes |

**Example Response (`GET /api/v1/findings/{id}`):**
```json
{
  "finding_id": "fnd_0042",
  "cve_id": "CVE-2025-53770",
  "asset": {
    "name": "Internal-External SharePoint 2019",
    "deployment_type": "on_prem",
    "internet_exposed": true,
    "product_scope_match": "affected",
    "data_sensitivity": "high",
    "is_management_plane": false
  },
  "raw_signals": {
    "cvss_v31_score": 9.8,
    "epss_score": 0.94,
    "epss_snapshot_date": "2025-07-22",
    "kev_listed": true,
    "kev_date_added": "2025-07-20",
    "vendor_priority_raw": "Critical - Actively Exploited",
    "timestamps": {
      "published_date": "2025-07-19",
      "first_known_exploitation_date": "2025-07-18",
      "advisory_date": "2025-07-22"
    }
  },
  "ml_prediction": {
    "model_version": "lgbm_cal_v1.0",
    "status": "bypassed_confirmed_kev",
    "prob_kev_horizon_180d": null,
    "note": "Already KEV-listed as of decision date; routed directly to Confirmed Exploitation tier.",
    "label_proxy_warning": "Offline ML probabilities predict KEV inclusion within 180d, an incomplete proxy."
  },
  "priority": {
    "tier": "P0_EMERGENCY",
    "within_tier_score": 97.4,
    "policy_version": "policy_v1.0",
    "rule_trace": [
      "SCOPE_MATCH == affected (on-premises SharePoint Server)",
      "ATTRIBUTION == CONFIRMED_CVE_EXPLOITED",
      "EXPOSURE == internet_exposed -> escalated to P0_EMERGENCY"
    ]
  },
  "uncertainty_and_conflicts": {
    "attribution_status": "CONFIRMED_CVE_EXPLOITED",
    "signal_conflicts": []
  },
  "remediation": {
    "status": "PATCHED_UNVERIFIED",
    "patch_verified": false,
    "residual_risk_flag": true,
    "checklist": [
      {"id": "chk_1", "label": "Verify SharePoint security update build installed", "done": false, "required": true},
      {"id": "chk_2", "label": "Rotate ASP.NET machine keys and restart IIS", "done": false, "required": true},
      {"id": "chk_3", "label": "Hunt for deployed web shells and anomalous artifacts", "done": false, "required": true},
      {"id": "chk_4", "label": "Review access/request logs since 2025-07-18", "done": false, "required": true}
    ]
  }
}
```

### 9.5 Relational Database Schema (Core Entities)

```mermaid
erDiagram
    ASSETS ||--o{ FINDINGS : has
    CVES ||--o{ FINDINGS : matches
    CVES ||--o{ THREAT_SNAPSHOTS : tracks_over_time
    FINDINGS ||--o{ SIGNAL_CONFLICTS : flags
    FINDINGS ||--o{ CHECKLIST_ITEMS : requires
    FINDINGS ||--o{ AUDIT_LOGS : records

    ASSETS {
        string id PK
        string name
        string product
        string version
        string deployment_type
        bool internet_exposed
        string data_sensitivity
        bool is_management_plane
        int criticality
    }
    CVES {
        string cve_id PK
        text description
        float cvss_score
        string cvss_vector
        string cwe_id
        date published_date
        date first_known_exploit_date
        date advisory_date
        date kev_date_added
    }
    THREAT_SNAPSHOTS {
        string cve_id FK
        date snapshot_date
        float epss_score
        float epss_percentile
        bool poc_exists
        bool kev_listed_at_t
    }
    FINDINGS {
        string id PK
        string asset_id FK
        string cve_id FK
        string product_scope_match
        float ml_prob_kev_h
        string policy_tier
        float within_tier_score
        string attribution_status
        string remediation_status
        bool residual_risk_flag
    }
    SIGNAL_CONFLICTS {
        string id PK
        string finding_id FK
        string code
        string message
    }
    CHECKLIST_ITEMS {
        string id PK
        string finding_id FK
        string label
        bool required
        bool done
        datetime completed_at
    }
    AUDIT_LOGS {
        string id PK
        string finding_id FK
        string actor
        string action
        text reason
        datetime created_at
    }
```

---

## 10. Tools & Technology Stack

Everything below is **free, open-source, widely documented, and runs on standard student laptops**.

| Layer | Primary Choice | Why Chosen | Alternative |
| :--- | :--- | :--- | :--- |
| **Language** | Python **3.11+** | Best ML, security-data, and API ecosystem | — |
| **Dependency Mgmt** | `uv` or `pip` + `venv` | Fast, deterministic lockfiles | Poetry / Conda |
| **Data Engineering** | `pandas` / `polars` + `pyarrow` (Parquet) + `duckdb` | Handles 200k+ CVEs & daily EPSS snapshots in seconds without heavy servers | Dask |
| **ML & Calibration** | `scikit-learn`, `lightgbm`, `xgboost`, `catboost` | Top performance on tabular CVE/EPSS features; easy to explain & reproduce | PyTorch *(overkill here)* |
| **Explainability** | `shap` (TreeExplainer) | Exact, fast local feature attributions for tree models | LIME |
| **Optional Text Ablation** | `sentence-transformers` (`all-MiniLM-L6-v2`) or `TfidfVectorizer` | Lightweight CPU-friendly NLP test for ablation `M4` | — |
| **Backend API** | `FastAPI` + `Pydantic v2` + `Uvicorn` + `SQLAlchemy 2.x` | Typed validation, auto-generated Swagger/OpenAPI docs, async-ready | Flask |
| **Database** | **SQLite** (dev/demo/offline viva) → **PostgreSQL** (optional Docker prod) | Zero-setup portability via SQLAlchemy | — |
| **Frontend Dashboard** | **Next.js (React) + TypeScript + Tailwind CSS + Recharts** (or `shadcn/ui`) | Clean, portfolio-grade security dashboard UI with crisp charts | **Streamlit** *(faster backup if frontend time is tight)* |
| **Optional Local LLM (P2)** | `Ollama` (`llama3.2:3b` or `qwen2.5:7b`) | Zero API cost, offline, privacy-safe, strictly downstream | Template-only (default) |
| **Testing & Quality** | `pytest`, `httpx`, `ruff`, `mypy` | Automated anti-leakage tests, scenario tests, clean code | — |
| **Experiment Tracking** | Versioned `experiments/<run_id>/` JSON + plots *(or MLflow)* | Simple, Git-friendly, zero infra overhead for thesis tables | Weights & Biases |
| **Packaging & CI** | `Docker` + `docker-compose`, `Git` + `GitHub Actions` | One-command setup & automated test checks on push | Makefile / scripts |

---

## 11. Recommended Project Structure

```text
vulnprior-web/
├── README.md                          # Setup, architecture overview, reproduction guide
├── Makefile                           # Common commands (sync, train, evaluate, api, test)
├── docker-compose.yml                 # Backend + Frontend (+ optional Postgres)
├── .env.example                       # Optional NVD API key, DB URL, LLM toggle (default off)
├── pyproject.toml                     # Python deps, ruff, pytest config
│
├── configs/
│   ├── data.yaml                      # Date cutoffs, horizon H, web-app CWE/CPE filter rules
│   ├── model.yaml                     # Feature lists, hyperparams, seeds, calibration
│   └── policy.yaml                    # Tier thresholds (τ), context weights, residual rules
│
├── data/                              # (Git-ignored large raw files; small fixtures committed)
│   ├── raw/                           # Downloaded NVD, KEV, EPSS archives
│   ├── processed/                     # Point-in-time Parquet snapshots & web-app cohort
│   └── fixtures/                      # Compact offline demo dataset + 4 case-study JSONs
│
├── src/
│   ├── __init__.py
│   ├── cli.py                         # Single entry-point CLI (sync, build, train, eval, demo)
│   ├── core/
│   │   ├── config.py                  # Pydantic settings loader
│   │   ├── db.py                      # SQLAlchemy engine & session
│   │   ├── models_db.py               # ORM tables (Assets, CVEs, Snapshots, Findings, Logs)
│   │   └── schemas.py                 # API & domain Pydantic schemas (strict enums)
│   ├── ingestion/
│   │   ├── nvd_client.py              # NVD API 2.0 client (rate-limit/retry/cache)
│   │   ├── kev_client.py              # CISA KEV JSON downloader
│   │   ├── epss_client.py             # FIRST EPSS historical archive / API client
│   │   ├── cwe_loader.py              # CWE taxonomy mapper
│   │   └── scanner_parsers.py         # (P1) OWASP ZAP / Trivy JSON importers
│   ├── features/
│   │   ├── web_cohort.py              # Reproducible web-app CVE filter rules
│   │   ├── snapshot_builder.py        # Strict point-in-time as_of_t feature assembler
│   │   ├── label_builder.py           # KEV horizon label + censoring logic
│   │   └── validators.py              # Hard anti-leakage assertions
│   ├── baselines/
│   │   ├── rules.py                   # B0–B6 (CVSS, EPSS, KEV, Ref [1], Ref [2], Ref [4])
│   │   └── __init__.py
│   ├── models/
│   │   ├── train.py                   # Chronological split trainer (LGBM, XGB, CatBoost)
│   │   ├── calibrate.py               # Platt / Isotonic calibration on validation split
│   │   ├── text_features.py           # (Ablation M4) TF-IDF / MiniLM embeddings
│   │   └── predict.py                 # Inference wrapper + SHAP TreeExplainer
│   ├── policy/
│   │   ├── scope_matcher.py           # On-prem vs SaaS & version applicability gate
│   │   ├── ranker.py                  # Layer B deterministic tiering & within-tier scorer
│   │   ├── conflicts.py               # Signal-disagreement detector
│   │   └── residual_risk.py           # Post-patch checklist rule engine
│   ├── explain/
│   │   ├── template_explainer.py      # Deterministic grounded explanation builder (default)
│   │   └── llm_explainer.py           # (P2 optional) Citation-locked Ollama enhancer
│   ├── evaluation/
│   │   ├── metrics.py                 # PR-AUC, Brier, ECE, Recall@K, NDCG@K, Workload Red.
│   │   ├── bootstrap.py               # 95% CIs + paired significance tests
│   │   ├── run_benchmark.py           # Evaluates B0–B6 vs M1–M5 on shared test set
│   │   └── plots.py                   # Publication-quality PR, calibration, lift plots
│   └── api/
│       ├── main.py                    # FastAPI app, CORS, error handlers
│       └── routes/                    # sync, assets, findings, policy, experiments
│
├── frontend/                          # Next.js + TypeScript + Tailwind dashboard
│   ├── package.json
│   ├── src/
│   │   ├── app/                       # /, /findings/[id], /assets, /residual, /benchmark
│   │   ├── components/                # QueueTable, SignalBadges, ShapChart, Checklist
│   │   └── lib/api.ts                 # Typed API client
│
├── experiments/                       # Committed summary results (metrics.json, plots, cards)
├── tests/
│   ├── test_no_leakage.py             # Critical point-in-time & horizon-purge tests
│   ├── test_baselines.py              # Verifies Ref [1] & Ref [2] rules exactly
│   ├── test_case_studies.py           # Executable CS1–CS4 scenario suite
│   ├── test_policy_and_conflicts.py   # Scope gating, conflicts, uncertainty enum tests
│   ├── test_residual_risk.py          # Closure blocking & audit trail tests
│   └── test_api.py                    # FastAPI integration tests
└── docs/
    ├── data_dictionary.md             # Exact feature & timestamp definitions
    ├── model_card.md                  # Intended use, limits, KEV proxy caveats
    └── architecture_decisions.md      # ADRs (why no LLM-as-ranker, why SQLite default, etc.)
```

---

## 12. Phased Roadmap & 4-Member Team Allocation

### 12.1 16-Week Execution Schedule

| Phase | Weeks | Core Deliverables | Exit Gate |
| :--- | :--- | :--- | :--- |
| **Phase 0: Foundations & Literature Closure** | W1–W2 | Finalize full-text verification of core papers (fix `to be verified` items & report typos); lock repo skeleton, configs, Docker/Python env, `data_dictionary.md`. | Clean repo + frozen `configs/data.yaml` + guide sign-off on `H` & cohort rules |
| **Phase 1: Data & Point-in-Time Pipeline** | W3–W5 | Build NVD, KEV, EPSS, CWE clients; create historical snapshots & web-app cohort; implement `label_builder.py` and `test_no_leakage.py`. | Zero leakage failures; offline Parquet fixtures committed |
| **Phase 2: Baselines, ML & Evaluation Lab** | W6–W9 | Implement `B0–B6`, train `M1–M5`, calibrate on val split, compute bootstrap CIs & plots, freeze final model artifact & `model_card.md`. | Reproducible `metrics.json` comparing every model on identical test set |
| **Phase 3: Policy Engine, API & Case Studies** | W10–W12 | Implement scope gate, Layer B ranker, conflict detector, residual-risk engine, template explainer, FastAPI endpoints, `test_case_studies.py`. | All 4 case-study tests & API tests green (`pytest`) |
| **Phase 4: Frontend Dashboard & Hardening** | W13–W14 | Build 5 dashboard screens (Queue, Detail+SHAP+Checklist, Assets, Residual Board, Benchmark Lab); add scanner JSON importer (P1) & export (P1). | Live end-to-end offline demo runs in `< 1 min` startup |
| **Phase 5: Viva, Thesis & Polish** | W15–W16 | Sync exact thesis numbers/plots from `experiments/`; rehearse demo (CS1–CS4 + Benchmark Lab); verify docs/ADRs; backup demo recording. | Submission-ready report + working live demo |

### 12.2 Suggested 4-Member Role Split (Balanced & Low-Conflict)

| Team Member | Primary Ownership | Secondary / Pairing Role |
| :--- | :--- | :--- |
| **Member 1 (e.g., V. Yaswanth)** | **Backend & Policy Architect:** FastAPI, DB schema, Layer B policy ranker, conflict detector, residual-risk engine, Docker setup | Integration lead & API tests |
| **Member 2 (e.g., Ch. Bhargavi)** | **Data Engineering Lead:** NVD/KEV/EPSS/CWE ingestion, web-app cohort rules, point-in-time snapshot builder, anti-leakage tests | Data dictionary & offline demo fixtures |
| **Member 3 (e.g., G. Phanindra)** | **ML & Evaluation Lead:** Baselines `B0–B6`, GBDT training (`M1–M5`), calibration, SHAP, bootstrap CIs, plots, model card | Literature full-text table reconciliation |
| **Member 4 (e.g., Sk. Sameera)** | **Frontend, UX & Case-Study QA:** Next.js dashboard (all 5 screens), case-study scenario harness (`CS1–CS4`), scanner JSON parser, report export | Final presentation & demo script |

*(Swap names freely — what matters is defining clean JSON/Parquet contracts between `ingestion → features → models → policy → api → frontend` in Week 1 so everyone builds in parallel without blocking each other.)*

---

## 13. Risks, Limitations & Mitigations

| Risk | Likelihood | Impact | Mitigation |
| :--- | :--- | :--- | :--- |
| **NVD historical CVSS revision drift** (latest NVD reflects edits made after `t`) | High | Medium | Explicitly document as a dataset limitation; snapshot raw timestamps; test sensitivity by dropping post-edit-prone fields. |
| **Extreme class imbalance** (`< 1%` CVEs enter KEV in 180d) | High | High | Use `PR-AUC`, `Recall@K`, and `NDCG@K` (never accuracy alone); report base rate; calibrate probabilities properly. |
| **KEV is an incomplete label proxy** (`[11]`) | Certain | High | Never call `y=0` "safe"; report as `no_kev_observed_in_horizon`; show persistent UI & model-card caveat. |
| **NVD API rate limits / slow initial backfill** | Medium | Medium | Use NVD bulk JSON feeds (or API key — free registration raises rate limit significantly) + local disk caching. |
| **ML fails to beat `EPSS-only` or `[1]` chaining** | Medium | Medium (academically valuable!) | Frame neutrally in `RQ1` — an honest finding showing *where* simple baselines are strong and *where* context/policy/residual-risk layers add operational value is strong research! |
| **Scope creep (Next.js + LLM + GNN + K8s)** | High | High | Lock **P0 first**; keep Streamlit as fallback if frontend slips past W13; keep LLM strictly optional **P2**; use historical vendor/product KEV rate instead of a complex heterogeneous GNN. |
| **Viva day Wi-Fi / API outage** | Medium | High | Commit self-contained `data/fixtures/` + SQLite demo DB so live demo runs 100% offline. |

---

## 14. Key Open Decisions to Confirm with Your Guide Before Coding

Before starting Phase 1, align briefly with Dr. Satyajeet Prakash on these 5 choices:

1. **Primary prediction horizon `H`:** Confirm **`H = 180` days** (aligns with recent work like `R15`) vs. `90` days (faster label maturation) — running both as sensitivity checks is easy.
2. **Primary evaluation cohort:** **Web-app CVE cohort** as primary + **Full CVE cohort** as secondary check (recommended — directly solves Gap 1!).
3. **Frontend stack:** **Next.js + TypeScript** (stronger engineering polish) vs. **Streamlit** (much faster to ship if timeline is tight).
4. **Optional LLM role:** Confirm whether to keep **deterministic template explanations only** (cleanest & safest) or add **toggleable local Ollama narration** strictly post-ranking (`FR-16`).
5. **Human/usability evaluation:** Decide whether to include a small optional structured walkthrough (e.g., 5–10 peers/faculty scoring clarity & trust of evidence traces *separately* from ranking metrics) or keep evaluation purely quantitative + 4 case-study scenarios.

---

*Document grounded directly in your workspace Literature Review & Case Study Report (`[1]`–`[22]`) and Screened Literature Matrix (`v2`). Do not claim any experimental result until generated and verified from `experiments/`.*
