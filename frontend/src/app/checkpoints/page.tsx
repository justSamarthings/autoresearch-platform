import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { ApiErrorBanner } from "@/components/ApiErrorBanner";
import { CheckpointUploadButton } from "@/components/CheckpointUploadButton";
import { fetchCheckpoints } from "@/lib/api";
import { formatTimestamp } from "@/lib/format";
import type { CheckpointListItem } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function CheckpointsPage() {
  let error: string | null = null;
  let items: CheckpointListItem[] = [];
  let total = 0;

  try {
    const list = await fetchCheckpoints({ limit: 200 });
    items = list.items;
    total = list.total;
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }

  return (
    <AppShell current="/checkpoints">
      <div className="mb-6">
        <h2 className="font-display text-3xl font-semibold tracking-tight">
          Checkpoints
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-mute">
          Registered checkpoint metadata linked to experiments. Upload a local{" "}
          <span className="font-mono">.pt</span> so Evaluate / Inference can run
          without Colab. Binaries stay on disk; DB stores path/metadata only.
        </p>
      </div>

      {error ? <ApiErrorBanner message={error} /> : null}

      {!error ? (
        <div className="overflow-x-auto rounded-lg border border-line bg-panel">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-line bg-wash/60 text-xs uppercase tracking-wide text-mute">
              <tr>
                <th className="px-4 py-3 font-medium">Checkpoint</th>
                <th className="px-4 py-3 font-medium">File</th>
                <th className="px-4 py-3 font-medium">Experiment</th>
                <th className="px-4 py-3 font-medium">val_bpb</th>
                <th className="px-4 py-3 font-medium">Created</th>
                <th className="px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-mute">
                    No checkpoints registered yet ({total} total).
                  </td>
                </tr>
              ) : (
                items.map((c) => {
                  const meta = c.metadata ?? {};
                  const expId =
                    typeof meta.experiment_id === "string"
                      ? meta.experiment_id
                      : null;
                  const val =
                    typeof meta.val_bpb === "number" ? meta.val_bpb : null;
                  const name =
                    c.checkpoint_path.split(/[/\\]/).pop() ?? c.checkpoint_path;
                  return (
                    <tr
                      key={c.id}
                      className="border-b border-line/70 last:border-0"
                    >
                      <td className="px-4 py-3">
                        <div className="font-mono text-xs text-ink">{name}</div>
                        <div className="mt-0.5 max-w-xs truncate font-mono text-[11px] text-mute">
                          {c.checkpoint_path}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {c.file_available ? (
                          <span className="text-accent-ink">on disk</span>
                        ) : (
                          <span className="text-mute">missing</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {expId ? (
                          <Link
                            href={`/experiments/${encodeURIComponent(expId)}`}
                            className="font-mono text-xs text-accent-ink underline-offset-2 hover:underline"
                          >
                            {expId}
                          </Link>
                        ) : (
                          <span className="font-mono text-xs text-mute">
                            {c.experiment_uuid.slice(0, 8)}…
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">
                        {val != null ? val.toFixed(6) : "—"}
                      </td>
                      <td className="px-4 py-3 text-xs text-mute">
                        {formatTimestamp(String(c.created_at))}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div className="flex flex-col gap-2">
                          <div className="flex flex-wrap gap-2">
                            <Link
                              href={`/evaluate?checkpoint=${c.id}`}
                              className="text-accent-ink underline-offset-2 hover:underline"
                            >
                              Evaluate
                            </Link>
                            <Link
                              href={`/inference?checkpoint=${c.id}`}
                              className="text-accent-ink underline-offset-2 hover:underline"
                            >
                              Infer
                            </Link>
                          </div>
                          <CheckpointUploadButton
                            checkpointId={c.id}
                            fileAvailable={c.file_available}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      ) : null}
    </AppShell>
  );
}
