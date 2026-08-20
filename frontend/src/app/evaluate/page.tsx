import { AppShell } from "@/components/AppShell";
import { ApiErrorBanner } from "@/components/ApiErrorBanner";
import { EvaluateForm } from "@/components/EvaluateForm";
import { fetchCheckpoints, fetchEvaluations } from "@/lib/api";
import { formatTimestamp, formatValBpb } from "@/lib/format";
import type { CheckpointListItem, Evaluation } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function EvaluatePage({
  searchParams,
}: {
  searchParams: Promise<{ checkpoint?: string }>;
}) {
  const params = await searchParams;
  let error: string | null = null;
  let checkpoints: CheckpointListItem[] = [];
  let evaluations: Evaluation[] = [];

  try {
    const [cp, ev] = await Promise.all([
      fetchCheckpoints({ limit: 200 }),
      fetchEvaluations({ limit: 50 }),
    ]);
    checkpoints = cp.items;
    evaluations = ev.items;
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }

  return (
    <AppShell current="/evaluate">
      <div className="mb-6">
        <h2 className="font-display text-3xl font-semibold tracking-tight">
          Evaluate
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-mute">
          Manually re-run{" "}
          <span className="font-mono text-ink">val_bpb</span> on a selected
          checkpoint and store the result in{" "}
          <span className="font-mono">evaluations</span>.
        </p>
      </div>

      {error ? <ApiErrorBanner message={error} /> : null}

      {!error ? (
        <div className="space-y-8">
          <EvaluateForm
            checkpoints={checkpoints}
            initialCheckpointId={params.checkpoint}
          />

          <section>
            <h3 className="font-display text-xl font-semibold tracking-tight">
              Recent evaluations
            </h3>
            <div className="mt-3 overflow-x-auto rounded-lg border border-line bg-panel">
              <table className="min-w-full text-left text-sm">
                <thead className="border-b border-line bg-wash/60 text-xs uppercase tracking-wide text-mute">
                  <tr>
                    <th className="px-4 py-3 font-medium">When</th>
                    <th className="px-4 py-3 font-medium">Checkpoint</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">val_bpb</th>
                    <th className="px-4 py-3 font-medium">Dataset</th>
                  </tr>
                </thead>
                <tbody>
                  {evaluations.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-8 text-center text-mute"
                      >
                        No evaluations yet.
                      </td>
                    </tr>
                  ) : (
                    evaluations.map((ev) => {
                      const val =
                        ev.metrics && typeof ev.metrics.val_bpb === "number"
                          ? ev.metrics.val_bpb
                          : null;
                      const name =
                        ev.checkpoint_path?.split(/[/\\]/).pop() ??
                        ev.checkpoint_id.slice(0, 8);
                      return (
                        <tr
                          key={ev.id}
                          className="border-b border-line/70 last:border-0"
                        >
                          <td className="px-4 py-3 text-xs text-mute">
                            {formatTimestamp(ev.created_at)}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs">{name}</td>
                          <td className="px-4 py-3 text-xs">{ev.status}</td>
                          <td className="px-4 py-3 font-mono text-xs">
                            {formatValBpb(val)}
                          </td>
                          <td className="px-4 py-3 text-xs text-mute">
                            {ev.dataset ?? "—"}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      ) : null}
    </AppShell>
  );
}
