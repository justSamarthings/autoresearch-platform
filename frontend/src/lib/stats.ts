import type { ExperimentDetail, ExperimentSummary } from "./types";

/** Tokens/sec from stored summary metrics when available (not invented). */
export function tokensPerSecond(detail: ExperimentDetail): number | null {
  const byName = Object.fromEntries(
    detail.metrics.map((m) => [m.metric_name, m.metric_value])
  );
  const tokens = byName.total_tokens;
  const seconds = byName.training_seconds ?? detail.duration_seconds;
  if (tokens == null || seconds == null || seconds <= 0) return null;
  return tokens / seconds;
}

export function sortByCreatedAsc(
  items: ExperimentSummary[]
): ExperimentSummary[] {
  return [...items].sort(
    (a, b) =>
      new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  );
}

export function bestValBpb(
  items: ExperimentSummary[]
): ExperimentSummary | null {
  const scored = items.filter((e) => e.val_bpb != null) as Array<
    ExperimentSummary & { val_bpb: number }
  >;
  if (scored.length === 0) return null;
  return scored.reduce((a, b) => (a.val_bpb <= b.val_bpb ? a : b));
}

export function configValue(
  detail: ExperimentDetail,
  key: string
): string {
  const cfg = detail.configuration;
  if (!cfg || cfg[key] === undefined || cfg[key] === null) return "—";
  const v = cfg[key];
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}
