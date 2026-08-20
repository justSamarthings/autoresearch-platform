import { AppShell } from "@/components/AppShell";
import { ApiErrorBanner } from "@/components/ApiErrorBanner";
import { InferenceForm } from "@/components/InferenceForm";
import { fetchCheckpoints, fetchInferenceRuns } from "@/lib/api";
import { formatTimestamp } from "@/lib/format";
import type { CheckpointListItem, InferenceRun } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function InferencePage({
  searchParams,
}: {
  searchParams: Promise<{ checkpoint?: string }>;
}) {
  const params = await searchParams;
  let error: string | null = null;
  let checkpoints: CheckpointListItem[] = [];
  let runs: InferenceRun[] = [];

  try {
    const [cp, inf] = await Promise.all([
      fetchCheckpoints({ limit: 200 }),
      fetchInferenceRuns({ limit: 50 }),
    ]);
    checkpoints = cp.items;
    runs = inf.items;
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }

  return (
    <AppShell current="/inference">
      <div className="mb-6">
        <h2 className="font-display text-3xl font-semibold tracking-tight">
          Inference
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-mute">
          Prompt a selected checkpoint and store the generation in{" "}
          <span className="font-mono">inference_runs</span>.
        </p>
      </div>

      {error ? <ApiErrorBanner message={error} /> : null}

      {!error ? (
        <div className="space-y-8">
          <InferenceForm
            checkpoints={checkpoints}
            initialCheckpointId={params.checkpoint}
          />

          <section>
            <h3 className="font-display text-xl font-semibold tracking-tight">
              Recent runs
            </h3>
            <div className="mt-3 space-y-3">
              {runs.length === 0 ? (
                <p className="rounded-lg border border-line bg-panel px-4 py-6 text-sm text-mute">
                  No inference runs yet.
                </p>
              ) : (
                runs.map((run) => {
                  const name =
                    run.checkpoint_path?.split(/[/\\]/).pop() ??
                    run.checkpoint_id.slice(0, 8);
                  return (
                    <article
                      key={run.id}
                      className="rounded-lg border border-line bg-panel p-4"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs text-mute">
                        <span className="font-mono">{name}</span>
                        <span>{formatTimestamp(run.created_at)}</span>
                      </div>
                      <p className="mt-2 text-sm">
                        <span className="text-mute">Prompt: </span>
                        {run.prompt}
                      </p>
                      <pre className="mt-2 whitespace-pre-wrap font-mono text-sm leading-relaxed text-ink">
                        {run.output_text ?? "—"}
                      </pre>
                    </article>
                  );
                })
              )}
            </div>
          </section>
        </div>
      ) : null}
    </AppShell>
  );
}
