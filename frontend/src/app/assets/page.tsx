"use client";

import React, { useState } from "react";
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
import type { DataSensitivity, DeploymentType, ProductScopeMatch } from "@/lib/types";
import { cn } from "@/lib/utils";

export default function AssetsPage() {
  const router = useRouter();
  const { assets, findings, addAsset, updateAsset, ingestFinding } = useAppState();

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
    setToast(`Added asset "${created.name}" to registry.`);
  };

  const handleIngest = (e: React.FormEvent) => {
    e.preventDefault();
    const effectiveAssetId = targetAssetId || assets[0]?.id;
    if (!effectiveAssetId || !cveId.trim() || !title.trim()) return;
    const clampedCvss = Math.min(10, Math.max(0, Number(cvss) || 0));
    const clampedEpss = Math.min(1, Math.max(0, Number(epss) || 0));
    const created = ingestFinding({
      cve_id: cveId,
      title,
      asset_id: effectiveAssetId,
      cvss_v31_score: clampedCvss,
      epss_score: clampedEpss,
      kev_listed: kevListed,
      cwe_id: cweId,
      product_scope_match: scopeMatch,
    });
    router.push(`/findings/${created.finding_id}`);
  };

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Header */}
      <section className="glass-card instrument-frame rounded-2xl p-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-accent">
            <Server className="h-3.5 w-3.5" />
            Layer B · Web-App Context &amp; Scope Matcher
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            Asset Registry &amp; <span className="gradient-text">Ingest</span>
          </h1>
          <p className="text-sm text-fg-muted">
            Toggle exposure, deployment type (<span className="font-mono">on_prem</span> vs{" "}
            <span className="font-mono">saas_managed</span>), or ingest new findings — the Triage Queue re-evaluates immediately.
          </p>
        </div>
        <div className="font-mono text-xs text-fg-muted">
          {assets.length} registered assets
        </div>
      </section>

      {toast && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-300">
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

      {/* Forms Row */}
      <div className="grid gap-6 xl:grid-cols-2">
        {/* Ingest Finding */}
        <form onSubmit={handleIngest} className="glass-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 font-display text-base font-bold">
            <Upload className="h-4 w-4 text-accent" />
            Quick Finding Ingest &amp; Scope Check
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-xs">
              <span className="text-fg-muted font-medium">CVE ID</span>
              <input
                value={cveId}
                onChange={(e) => setCveId(e.target.value)}
                required
                className="w-full rounded-xl border border-border bg-surface-2/60 px-3 py-2 font-mono text-xs focus:border-accent-border focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-fg-muted font-medium">CWE ID</span>
              <input
                value={cweId}
                onChange={(e) => setCweId(e.target.value)}
                className="w-full rounded-xl border border-border bg-surface-2/60 px-3 py-2 font-mono text-xs focus:border-accent-border focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-xs sm:col-span-2">
              <span className="text-fg-muted font-medium">Finding Title</span>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="w-full rounded-xl border border-border bg-surface-2/60 px-3 py-2 text-xs focus:border-accent-border focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-xs sm:col-span-2">
              <span className="text-fg-muted font-medium">Target Asset</span>
              <select
                value={targetAssetId || assets[0]?.id || ""}
                onChange={(e) => setTargetAssetId(e.target.value)}
                className="w-full rounded-xl border border-border bg-surface-2/60 px-3 py-2 text-xs focus:border-accent-border focus:outline-none"
              >
                {assets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.deployment_type} · {a.internet_exposed ? "Internet" : "Internal"})
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-fg-muted font-medium">CVSS v3.1 (0–10)</span>
              <input
                type="number"
                min={0}
                max={10}
                step={0.1}
                value={cvss}
                onChange={(e) => setCvss(parseFloat(e.target.value) || 0)}
                className="w-full rounded-xl border border-border bg-surface-2/60 px-3 py-2 font-mono text-xs focus:border-accent-border focus:outline-none"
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
                className="w-full rounded-xl border border-border bg-surface-2/60 px-3 py-2 font-mono text-xs focus:border-accent-border focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-fg-muted font-medium">Product Scope Match</span>
              <select
                value={scopeMatch}
                onChange={(e) => setScopeMatch(e.target.value as ProductScopeMatch)}
                className="w-full rounded-xl border border-border bg-surface-2/60 px-3 py-2 text-xs focus:border-accent-border focus:outline-none"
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
          <button
            type="submit"
            className="btn-accent w-full rounded-xl px-4 py-2.5 text-xs font-semibold"
          >
            Score &amp; Open Finding
          </button>
        </form>

        {/* Add Asset */}
        <form onSubmit={handleAddAsset} className="glass-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 font-display text-base font-bold">
            <Plus className="h-4 w-4 text-accent" />
            Register Web-App Asset
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-xs">
              <span className="text-fg-muted font-medium">Asset Name</span>
              <input
                value={assetName}
                onChange={(e) => setAssetName(e.target.value)}
                placeholder="e.g., Partner Billing Portal"
                required
                className="w-full rounded-xl border border-border bg-surface-2/60 px-3 py-2 text-xs focus:border-accent-border focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-fg-muted font-medium">Owner</span>
              <input
                value={owner}
                onChange={(e) => setOwner(e.target.value)}
                className="w-full rounded-xl border border-border bg-surface-2/60 px-3 py-2 text-xs focus:border-accent-border focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-fg-muted font-medium">Product</span>
              <input
                value={product}
                onChange={(e) => setProduct(e.target.value)}
                placeholder="e.g., Apache Tomcat"
                required
                className="w-full rounded-xl border border-border bg-surface-2/60 px-3 py-2 text-xs focus:border-accent-border focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-fg-muted font-medium">Version</span>
              <input
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                placeholder="e.g., 10.1.24"
                className="w-full rounded-xl border border-border bg-surface-2/60 px-3 py-2 font-mono text-xs focus:border-accent-border focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-fg-muted font-medium">Deployment Type</span>
              <select
                value={deploymentType}
                onChange={(e) => setDeploymentType(e.target.value as DeploymentType)}
                className="w-full rounded-xl border border-border bg-surface-2/60 px-3 py-2 text-xs focus:border-accent-border focus:outline-none"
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
                className="w-full rounded-xl border border-border bg-surface-2/60 px-3 py-2 text-xs focus:border-accent-border focus:outline-none"
              >
                <option value="low">low</option>
                <option value="medium">medium</option>
                <option value="high">high</option>
                <option value="critical">critical</option>
              </select>
            </label>
            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={internetExposed}
                onChange={(e) => setInternetExposed(e.target.checked)}
                className="h-4 w-4 rounded accent-teal-600"
              />
              Internet Exposed
            </label>
            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer pt-1">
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
            className="w-full rounded-xl border border-border-strong bg-surface-2 px-4 py-2.5 text-xs font-semibold text-fg transition hover:border-accent-border"
          >
            Add Asset to Registry
          </button>
        </form>
      </div>

      {/* Asset Table */}
      <section className="glass-card overflow-hidden rounded-2xl">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border bg-surface-2/60 font-mono text-[10px] uppercase tracking-wider text-fg-subtle">
                <th className="py-3 pl-5 pr-3">Asset</th>
                <th className="py-3 px-3">Deployment</th>
                <th className="py-3 px-3">Exposure Toggle</th>
                <th className="py-3 px-3">Sensitivity</th>
                <th className="py-3 px-3">Mgmt Plane</th>
                <th className="py-3 px-3">Controls</th>
                <th className="py-3 pl-2 pr-5 text-right">Findings</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {assets.map((asset) => {
                const count = findings.filter((f) => f.asset_id === asset.id).length;
                return (
                  <tr key={asset.id} className="hover:bg-accent-soft/50 transition-colors">
                    <td className="py-3.5 pl-5 pr-3">
                      <div className="font-semibold text-fg">{asset.name}</div>
                      <div className="font-mono text-[10px] text-fg-subtle">
                        {asset.product} · {asset.version}
                      </div>
                    </td>
                    <td className="py-3.5 px-3">
                      <span className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-2 px-2 py-0.5 font-mono text-[10px]">
                        {asset.deployment_type === "saas_managed" ? (
                          <Cloud className="h-3 w-3 text-cyan-500" />
                        ) : (
                          <Server className="h-3 w-3 text-accent" />
                        )}
                        {asset.deployment_type}
                      </span>
                    </td>
                    <td className="py-3.5 px-3">
                      <button
                        type="button"
                        onClick={() =>
                          updateAsset({ ...asset, internet_exposed: !asset.internet_exposed })
                        }
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold transition",
                          asset.internet_exposed
                            ? "border-rose-500/35 bg-rose-500/12 text-rose-600 dark:text-rose-300"
                            : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        )}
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
                    </td>
                    <td className="py-3.5 px-3 font-mono uppercase text-[11px] text-fg-muted">
                      {asset.data_sensitivity}
                    </td>
                    <td className="py-3.5 px-3">
                      {asset.is_management_plane ? (
                        <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-300 font-medium">
                          <Shield className="h-3.5 w-3.5" /> Yes
                        </span>
                      ) : (
                        <span className="text-fg-subtle">No</span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 max-w-[220px]">
                      <div className="flex flex-wrap gap-1">
                        {asset.compensating_controls.map((ctrl) => (
                          <span
                            key={ctrl}
                            className="rounded bg-surface-2 px-1.5 py-0.5 text-[10px] text-fg-muted"
                          >
                            {ctrl}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-3.5 pl-2 pr-5 text-right font-mono font-semibold tabular-nums">
                      {count}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
