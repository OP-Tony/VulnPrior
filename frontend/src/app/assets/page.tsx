"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Cloud,
  Globe,
  Lock,
  Plus,
  Server,
  Shield,
  Upload,
} from "lucide-react";
import { useAppState } from "@/lib/store";
import { evaluatePolicy } from "@/lib/policy-engine";
import type { DataSensitivity, DeploymentType, ProductScopeMatch } from "@/lib/types";
import { cn } from "@/lib/utils";

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

export default function AssetsPage() {
  const router = useRouter();
  const { assets, findings, policyWeights, assetsById, addAsset, updateAsset, ingestFinding } =
    useAppState();

  const [panelTab, setPanelTab] = useState<"ingest" | "register" | null>(null);

  const [assetName, setAssetName] = useState("");
  const [product, setProduct] = useState("");
  const [version, setVersion] = useState("");
  const [deploymentType, setDeploymentType] = useState<DeploymentType>("self_hosted");
  const [internetExposed, setInternetExposed] = useState(true);
  const [dataSensitivity, setDataSensitivity] = useState<DataSensitivity>("high");
  const [isMgmt, setIsMgmt] = useState(false);
  const [owner, setOwner] = useState("AppSec Team");

  const [cveId, setCveId] = useState("CVE-2026-41209");
  const [title, setTitle] = useState("Sample Web Admin Template Injection");
  const [targetAssetId, setTargetAssetId] = useState(assets[0]?.id ?? "");
  const [cvss, setCvss] = useState(8.8);
  const [epss, setEpss] = useState(0.42);
  const [cweId, setCweId] = useState("CWE-94");
  const [kevListed, setKevListed] = useState(false);
  const [scopeMatch, setScopeMatch] = useState<ProductScopeMatch>("affected");
  const [toast, setToast] = useState<string | null>(null);

  const handleAddAsset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assetName.trim() || !product.trim()) return;
    const created = addAsset({
      name: assetName.trim(),
      product: product.trim(),
      version: version.trim() || "1.0",
      deployment_type: deploymentType,
      internet_exposed: internetExposed,
      data_sensitivity: dataSensitivity,
      is_management_plane: isMgmt,
      criticality: dataSensitivity === "critical" ? 5 : dataSensitivity === "high" ? 4 : 3,
      auth_surface: internetExposed ? "public" : "internal",
      compensating_controls: internetExposed ? ["Reverse Proxy"] : ["VPN Only"],
      owner: owner.trim() || "Engineering",
    });
    setAssetName("");
    setProduct("");
    setVersion("");
    setTargetAssetId(created.id);
    setPanelTab(null);
    setToast(`Registered "${created.name}" in asset command grid.`);
  };

  const handleIngest = (e: React.FormEvent) => {
    e.preventDefault();
    const effectiveAssetId = targetAssetId || assets[0]?.id;
    if (!effectiveAssetId || !cveId.trim() || !title.trim()) return;
    const created = ingestFinding({
      cve_id: cveId,
      title,
      asset_id: effectiveAssetId,
      cvss_v31_score: Math.min(10, Math.max(0, Number(cvss) || 0)),
      epss_score: Math.min(1, Math.max(0, Number(epss) || 0)),
      kev_listed: kevListed,
      cwe_id: cweId,
      product_scope_match: scopeMatch,
    });
    router.push(`/findings/${created.finding_id}`);
  };

  const exposedCount = assets.filter((a) => a.internet_exposed).length;
  const saasCount = assets.filter((a) => a.deployment_type === "saas_managed").length;

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Header */}
      <section className="desk-panel hud-plate rounded-lg p-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1.5 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-accent">
            <Server className="h-3.5 w-3.5" />
            Layer B · CRM Asset Command &amp; Scope Matcher
          </div>
          <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight">
            Asset Accounts &amp; <span className="gradient-text">Exposure Control</span>
          </h1>
          <p className="text-[12.5px] text-fg-muted">
            Flip any app between <strong className="text-fg">Internet</strong> and{" "}
            <strong className="text-fg">Internal</strong> right on its card — the Risk Exchange re-scores instantly.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setPanelTab(panelTab === "register" ? null : "register")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-semibold transition",
              panelTab === "register"
                ? "border-accent-2-border bg-accent-2-soft text-accent-2"
                : "border-border-strong bg-surface-2 text-fg hover:border-accent-2-border"
            )}
          >
            <Plus className="h-3.5 w-3.5" />
            New Asset
          </button>
          <button
            type="button"
            onClick={() => setPanelTab(panelTab === "ingest" ? null : "ingest")}
            className="btn-accent inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-bold"
          >
            <Upload className="h-3.5 w-3.5" />
            Ingest Finding
          </button>
        </div>
      </section>

      {/* Compact Stats Bar */}
      <div className="grid grid-cols-3 gap-3">
        <div className="desk-panel rounded-lg px-4 py-3 flex items-center justify-between">
          <span className="font-mono text-[10px] uppercase tracking-wider text-fg-subtle">Total Apps</span>
          <span className="font-display text-xl font-bold tabular-nums">{assets.length}</span>
        </div>
        <div className="desk-panel rounded-lg px-4 py-3 flex items-center justify-between">
          <span className="font-mono text-[10px] uppercase tracking-wider text-fg-subtle">Internet-Facing</span>
          <span className="font-display text-xl font-bold tabular-nums text-rose-600 dark:text-rose-400">
            {exposedCount}
          </span>
        </div>
        <div className="desk-panel rounded-lg px-4 py-3 flex items-center justify-between">
          <span className="font-mono text-[10px] uppercase tracking-wider text-fg-subtle">SaaS Managed</span>
          <span className="font-display text-xl font-bold tabular-nums text-accent-2">
            {saasCount}
          </span>
        </div>
      </div>

      {toast && (
        <div className="flex items-center justify-between gap-2 rounded-md border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-300">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {toast}
          </span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="font-mono text-[10px] uppercase opacity-75 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Expandable Workbench Drawer for Ingest / Register */}
      {panelTab === "ingest" && (
        <form onSubmit={handleIngest} className="desk-panel hud-plate rounded-lg p-5 space-y-4 animate-fade-up">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-display text-base font-bold">
              <Upload className="h-4 w-4 text-accent" />
              Ingest &amp; Score New Finding
            </div>
            <button
              type="button"
              onClick={() => setPanelTab(null)}
              className="font-mono text-[10px] text-fg-subtle hover:text-fg"
            >
              Close ×
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="space-y-1 text-xs">
              <span className="text-fg-muted font-medium">CVE ID</span>
              <input
                value={cveId}
                onChange={(e) => setCveId(e.target.value)}
                required
                className="w-full rounded border border-border bg-surface-2 px-3 py-2 font-mono text-xs focus:border-accent-2-border focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-fg-muted font-medium">CWE ID</span>
              <input
                value={cweId}
                onChange={(e) => setCweId(e.target.value)}
                className="w-full rounded border border-border bg-surface-2 px-3 py-2 font-mono text-xs focus:border-accent-2-border focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-xs sm:col-span-2">
              <span className="text-fg-muted font-medium">Title</span>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="w-full rounded border border-border bg-surface-2 px-3 py-2 text-xs focus:border-accent-2-border focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-xs sm:col-span-2">
              <span className="text-fg-muted font-medium">Target Asset</span>
              <select
                value={targetAssetId || assets[0]?.id || ""}
                onChange={(e) => setTargetAssetId(e.target.value)}
                className="w-full rounded border border-border bg-surface-2 px-3 py-2 text-xs focus:border-accent-2-border focus:outline-none"
              >
                {assets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.deployment_type} · {a.internet_exposed ? "Internet" : "Internal"})
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-fg-muted font-medium">CVSS (0–10)</span>
              <input
                type="number"
                min={0}
                max={10}
                step={0.1}
                value={cvss}
                onChange={(e) => setCvss(parseFloat(e.target.value) || 0)}
                className="w-full rounded border border-border bg-surface-2 px-3 py-2 font-mono text-xs focus:border-accent-2-border focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-fg-muted font-medium">EPSS (0–1)</span>
              <input
                type="number"
                min={0}
                max={1}
                step={0.01}
                value={epss}
                onChange={(e) => setEpss(parseFloat(e.target.value) || 0)}
                className="w-full rounded border border-border bg-surface-2 px-3 py-2 font-mono text-xs focus:border-accent-2-border focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-fg-muted font-medium">Scope Match</span>
              <select
                value={scopeMatch}
                onChange={(e) => setScopeMatch(e.target.value as ProductScopeMatch)}
                className="w-full rounded border border-border bg-surface-2 px-3 py-2 text-xs focus:border-accent-2-border focus:outline-none"
              >
                <option value="affected">affected</option>
                <option value="unaffected">unaffected (gate OUT_OF_SCOPE)</option>
                <option value="unknown">unknown</option>
              </select>
            </label>
            <label className="flex items-center gap-2 pt-5 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={kevListed}
                onChange={(e) => setKevListed(e.target.checked)}
                className="h-4 w-4 rounded accent-rose-500"
              />
              Confirmed in CISA KEV
            </label>
          </div>
          <button type="submit" className="btn-accent rounded-md px-5 py-2 text-xs font-bold">
            Score &amp; Open Case File
          </button>
        </form>
      )}

      {panelTab === "register" && (
        <form onSubmit={handleAddAsset} className="desk-panel hud-plate rounded-lg p-5 space-y-4 animate-fade-up">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-display text-base font-bold">
              <Plus className="h-4 w-4 text-accent-2" />
              Register New Web Application
            </div>
            <button
              type="button"
              onClick={() => setPanelTab(null)}
              className="font-mono text-[10px] text-fg-subtle hover:text-fg"
            >
              Close ×
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="space-y-1 text-xs">
              <span className="text-fg-muted font-medium">Asset Name</span>
              <input
                value={assetName}
                onChange={(e) => setAssetName(e.target.value)}
                placeholder="Partner Billing Portal"
                required
                className="w-full rounded border border-border bg-surface-2 px-3 py-2 text-xs focus:border-accent-2-border focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-fg-muted font-medium">Owner Team</span>
              <input
                value={owner}
                onChange={(e) => setOwner(e.target.value)}
                className="w-full rounded border border-border bg-surface-2 px-3 py-2 text-xs focus:border-accent-2-border focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-fg-muted font-medium">Product</span>
              <input
                value={product}
                onChange={(e) => setProduct(e.target.value)}
                placeholder="Apache Tomcat"
                required
                className="w-full rounded border border-border bg-surface-2 px-3 py-2 text-xs focus:border-accent-2-border focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-fg-muted font-medium">Version</span>
              <input
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                placeholder="10.1.24"
                className="w-full rounded border border-border bg-surface-2 px-3 py-2 font-mono text-xs focus:border-accent-2-border focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-fg-muted font-medium">Deployment</span>
              <select
                value={deploymentType}
                onChange={(e) => setDeploymentType(e.target.value as DeploymentType)}
                className="w-full rounded border border-border bg-surface-2 px-3 py-2 text-xs focus:border-accent-2-border focus:outline-none"
              >
                <option value="on_prem">on_prem</option>
                <option value="self_hosted">self_hosted</option>
                <option value="saas_managed">saas_managed</option>
              </select>
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-fg-muted font-medium">Data Sensitivity</span>
              <select
                value={dataSensitivity}
                onChange={(e) => setDataSensitivity(e.target.value as DataSensitivity)}
                className="w-full rounded border border-border bg-surface-2 px-3 py-2 text-xs focus:border-accent-2-border focus:outline-none"
              >
                <option value="low">low</option>
                <option value="medium">medium</option>
                <option value="high">high</option>
                <option value="critical">critical</option>
              </select>
            </label>
            <label className="flex items-center gap-2 pt-5 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={internetExposed}
                onChange={(e) => setInternetExposed(e.target.checked)}
                className="h-4 w-4 rounded accent-amber-500"
              />
              Internet Exposed
            </label>
            <label className="flex items-center gap-2 pt-5 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={isMgmt}
                onChange={(e) => setIsMgmt(e.target.checked)}
                className="h-4 w-4 rounded accent-amber-500"
              />
              Management Plane
            </label>
          </div>
          <button
            type="submit"
            className="rounded-md border border-accent-2-border bg-accent-2-soft px-5 py-2 text-xs font-bold text-accent-2 hover:bg-accent-2/20 transition"
          >
            Add Asset Card
          </button>
        </form>
      )}

      {/* CRM Account Card Grid */}
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {assets.map((asset) => {
          const linked = findings.filter((f) => f.asset_id === asset.id);
          const p0Linked = linked.filter(
            (f) => evaluatePolicy(f, assetsById[f.asset_id], policyWeights).tier === "P0_EMERGENCY"
          ).length;

          return (
            <article
              key={asset.id}
              className="desk-panel glass-card-hover rounded-lg p-4 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                {/* Account Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={cn(
                        "flex h-9 w-9 shrink-0 items-center justify-center rounded border font-mono text-xs font-bold",
                        asset.internet_exposed
                          ? "border-rose-500/35 bg-rose-500/12 text-rose-600 dark:text-rose-300"
                          : "border-accent-2-border bg-accent-2-soft text-accent-2"
                      )}
                    >
                      {asset.deployment_type === "saas_managed" ? (
                        <Cloud className="h-4 w-4" />
                      ) : (
                        <Server className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <h2 className="font-display text-sm font-bold text-fg truncate">
                        {asset.name}
                      </h2>
                      <div className="font-mono text-[10px] text-fg-subtle truncate">
                        {asset.product} · v{asset.version}
                      </div>
                    </div>
                  </div>

                  {/* Live Exposure Flip */}
                  <button
                    type="button"
                    onClick={() =>
                      updateAsset({ ...asset, internet_exposed: !asset.internet_exposed })
                    }
                    className={cn(
                      "inline-flex items-center gap-1 rounded border px-2 py-1 font-mono text-[9.5px] font-bold uppercase shrink-0 transition",
                      asset.internet_exposed
                        ? "border-rose-500/40 bg-rose-500/12 text-rose-600 dark:text-rose-300 hover:bg-rose-500/20"
                        : "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20"
                    )}
                    title="Click to toggle internet exposure live"
                  >
                    {asset.internet_exposed ? (
                      <>
                        <Globe className="h-3 w-3" /> Internet
                      </>
                    ) : (
                      <>
                        <Lock className="h-3 w-3" /> Internal
                      </>
                    )}
                  </button>
                </div>

                {/* Context Meter */}
                <div className="grid grid-cols-3 gap-2 rounded border border-border bg-surface-2/50 p-2.5 font-mono text-[10px]">
                  <div>
                    <div className="text-[9px] text-fg-subtle">SENSITIVITY</div>
                    <div className="font-bold uppercase text-fg">{asset.data_sensitivity}</div>
                  </div>
                  <div>
                    <div className="text-[9px] text-fg-subtle">CRITICALITY</div>
                    <div className="mt-0.5 flex gap-0.5">
                      {[1, 2, 3, 4, 5].map((lvl) => (
                        <span
                          key={lvl}
                          className={cn(
                            "h-2 w-3 rounded-[1px]",
                            lvl <= asset.criticality ? "bg-accent" : "bg-surface-3"
                          )}
                        />
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="text-[9px] text-fg-subtle">DEPLOY</div>
                    <div className="font-bold text-fg truncate">{asset.deployment_type}</div>
                  </div>
                </div>

                {/* Controls */}
                <div className="flex flex-wrap gap-1">
                  {asset.is_management_plane && (
                    <span className="inline-flex items-center gap-1 rounded border border-accent-border bg-accent-soft px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-accent">
                      <Shield className="h-2.5 w-2.5" /> Mgmt Plane
                    </span>
                  )}
                  {asset.compensating_controls.map((ctrl) => (
                    <span
                      key={ctrl}
                      className="rounded border border-border bg-surface-2 px-1.5 py-0.5 text-[10px] text-fg-muted"
                    >
                      {ctrl}
                    </span>
                  ))}
                </div>
              </div>

              {/* Footer */}
              <div className="flex items-center justify-between pt-3 border-t border-border">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border-strong bg-surface-2 font-mono text-[9px] font-bold text-fg">
                    {initialsOf(asset.owner)}
                  </span>
                  <span className="text-[11px] text-fg-muted truncate">{asset.owner}</span>
                </div>
                <div className="flex items-center gap-2 font-mono text-[10.5px] shrink-0">
                  {p0Linked > 0 && (
                    <span className="rounded border border-rose-500/35 bg-rose-500/12 px-1.5 py-0.5 font-bold text-rose-600 dark:text-rose-300">
                      {p0Linked} P0
                    </span>
                  )}
                  <Link href="/" className="font-bold text-fg hover:text-accent">
                    {linked.length} finding{linked.length === 1 ? "" : "s"}
                  </Link>
                </div>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}
