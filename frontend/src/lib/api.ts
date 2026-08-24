import type {
  CheckpointListItem,
  CheckpointListResponse,
  Evaluation,
  EvaluationListResponse,
  ExperimentDetail,
  ExperimentListResponse,
  InferenceListResponse,
  InferenceRun,
} from "./types";

export function getApiBaseUrl(): string {
  return (
    process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ||
    "http://127.0.0.1:8000"
  );
}

async function apiGet<T>(path: string): Promise<T> {
  const url = `${getApiBaseUrl()}${path}`;
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`API ${res.status} ${path}: ${body.slice(0, 200)}`);
  }
  return res.json() as Promise<T>;
}

async function apiPost<T>(path: string, body: unknown): Promise<T> {
  const url = `${getApiBaseUrl()}${path}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`API ${res.status} ${path}: ${text.slice(0, 200)}`);
  }
  return res.json() as Promise<T>;
}

export async function fetchExperiments(options?: {
  limit?: number;
  offset?: number;
  status?: string;
}): Promise<ExperimentListResponse> {
  const params = new URLSearchParams();
  params.set("limit", String(options?.limit ?? 100));
  params.set("offset", String(options?.offset ?? 0));
  if (options?.status) params.set("status", options.status);
  return apiGet<ExperimentListResponse>(`/api/v1/experiments?${params}`);
}

export async function fetchExperiment(
  experimentId: string
): Promise<ExperimentDetail> {
  return apiGet<ExperimentDetail>(
    `/api/v1/experiments/${encodeURIComponent(experimentId)}`
  );
}

export async function fetchHealth(): Promise<{ status: string }> {
  return apiGet<{ status: string }>("/health");
}

export async function fetchCheckpoints(options?: {
  limit?: number;
  offset?: number;
}): Promise<CheckpointListResponse> {
  const params = new URLSearchParams();
  params.set("limit", String(options?.limit ?? 100));
  params.set("offset", String(options?.offset ?? 0));
  return apiGet<CheckpointListResponse>(`/api/v1/checkpoints?${params}`);
}

export async function uploadCheckpointFile(
  checkpointId: string,
  file: File
): Promise<CheckpointListItem> {
  const url = `${getApiBaseUrl()}/api/v1/checkpoints/${encodeURIComponent(checkpointId)}/upload`;
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(url, { method: "POST", body: form, cache: "no-store" });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`API ${res.status} upload: ${text.slice(0, 200)}`);
  }
  return res.json() as Promise<CheckpointListItem>;
}

export async function fetchEvaluations(options?: {
  limit?: number;
  offset?: number;
}): Promise<EvaluationListResponse> {
  const params = new URLSearchParams();
  params.set("limit", String(options?.limit ?? 50));
  params.set("offset", String(options?.offset ?? 0));
  return apiGet<EvaluationListResponse>(`/api/v1/evaluations?${params}`);
}

export async function createEvaluation(body: {
  checkpoint_id: string;
  dataset?: string;
  configuration?: Record<string, unknown>;
  run?: boolean;
  metrics?: Record<string, unknown>;
}): Promise<Evaluation> {
  return apiPost<Evaluation>("/api/v1/evaluations", body);
}

export async function fetchInferenceRuns(options?: {
  limit?: number;
  offset?: number;
}): Promise<InferenceListResponse> {
  const params = new URLSearchParams();
  params.set("limit", String(options?.limit ?? 50));
  params.set("offset", String(options?.offset ?? 0));
  return apiGet<InferenceListResponse>(`/api/v1/inference?${params}`);
}

export async function createInference(body: {
  checkpoint_id: string;
  prompt: string;
  generation_params?: Record<string, unknown>;
  run?: boolean;
  output_text?: string;
}): Promise<InferenceRun> {
  return apiPost<InferenceRun>("/api/v1/inference", body);
}
