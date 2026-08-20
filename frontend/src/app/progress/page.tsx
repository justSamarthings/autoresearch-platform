import { AppShell } from "@/components/AppShell";
import { ApiErrorBanner } from "@/components/ApiErrorBanner";
import { ProgressChart } from "@/components/ProgressChart";
import { fetchExperiments } from "@/lib/api";
import type { ExperimentSummary } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function ProgressPage() {
  let error: string | null = null;
  let items: ExperimentSummary[] = [];

  try {
    const list = await fetchExperiments({ limit: 200 });
    items = list.items;
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }

  return (
    <AppShell current="/progress">
      <div className="mb-6">
        <h2 className="font-display text-3xl font-semibold tracking-tight">
          Research progress
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-mute">
          Experiment sequence vs{" "}
          <span className="font-mono text-ink">val_bpb</span> (lower is better),
          with parent links when lineage is recorded.
        </p>
      </div>

      {error ? <ApiErrorBanner message={error} /> : null}
      {!error ? <ProgressChart items={items} /> : null}
    </AppShell>
  );
}
