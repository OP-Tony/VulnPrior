import { INITIAL_ASSETS, INITIAL_FINDINGS, MOCK_BENCHMARK } from "./mock-data";
import type { Asset, BenchmarkPayload, Finding } from "./types";

const USE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK_DATA !== "false";
const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000/api/v1";

export const apiConfig = {
  useMock: USE_MOCK,
  baseUrl: API_BASE,
};

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  if (!res.ok) {
    throw new Error(`API ${res.status} ${res.statusText} (${path})`);
  }
  return res.json() as Promise<T>;
}

/**
 * Contract-first data layer mirroring PRD Section 9.4 REST endpoints.
 * Flips cleanly from local preview fixtures to FastAPI by setting
 * NEXT_PUBLIC_USE_MOCK_DATA=false in .env.local.
 */
export async function loadInitialAssets(): Promise<Asset[]> {
  if (USE_MOCK) return INITIAL_ASSETS;
  return fetchJson<Asset[]>("/assets");
}

export async function loadInitialFindings(): Promise<Finding[]> {
  if (USE_MOCK) return INITIAL_FINDINGS;
  return fetchJson<Finding[]>("/findings");
}

export async function loadBenchmark(): Promise<BenchmarkPayload> {
  if (USE_MOCK) return MOCK_BENCHMARK;
  return fetchJson<BenchmarkPayload>("/experiments/latest");
}
