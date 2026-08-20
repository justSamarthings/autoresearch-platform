import { AppShell } from "@/components/AppShell";
import { ApiErrorBanner } from "@/components/ApiErrorBanner";
import { ComparePicker } from "@/components/ComparePicker";
import { CompareTable } from "@/components/CompareTable";
import { fetchExperiment, fetchExperiments } from "@/lib/api";
import type { ExperimentDetail, ExperimentSummary } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function ComparePage({
  searchParams,
}: {
  searchParams: Promise<{ ids?: string }>;
}) {
  const params = await searchParams;
  const selectedIds = (params.ids ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  let error: string | null = null;
  let experiments: ExperimentSummary[] = [];
  let details: ExperimentDetail[] = [];

  try {
    const list = await fetchExperiments({ limit: 200 });
    experiments = list.items;
    if (selectedIds.length > 0) {
      const loaded = await Promise.all(
        selectedIds.map(async (id) => {
          try {
            return await fetchExperiment(id);
          } catch {
            return null;
          }
        })
      );
      details = loaded.filter((d): d is ExperimentDetail => d != null);
    }
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }

  return (
    <AppShell current="/compare">
      <div className="mb-6">
        <h2 className="font-display text-3xl font-semibold tracking-tight">
          Compare
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-mute">
          Side-by-side architecture, hyperparameters, val_bpb, duration,
          throughput (from stored tokens/training_seconds), and status.
          Differing rows are highlighted.
        </p>
      </div>

      {error ? <ApiErrorBanner message={error} /> : null}

      {!error ? (
        <div className="space-y-6">
          <ComparePicker
            experiments={experiments}
            selectedIds={selectedIds}
          />
          <CompareTable details={details} />
        </div>
      ) : null}
    </AppShell>
  );
}
