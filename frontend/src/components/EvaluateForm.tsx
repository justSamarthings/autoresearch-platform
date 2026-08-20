"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createEvaluation } from "@/lib/api";
import type { CheckpointListItem } from "@/lib/types";

export function EvaluateForm({
  checkpoints,
  initialCheckpointId,
}: {
  checkpoints: CheckpointListItem[];
  initialCheckpointId?: string;
}) {
  const router = useRouter();
  const [checkpointId, setCheckpointId] = useState(
    initialCheckpointId &&
      checkpoints.some((c) => c.id === initialCheckpointId)
      ? initialCheckpointId
      : checkpoints[0]?.id ?? ""
  );
  const [device, setDevice] = useState("cpu");
  const [batchSize, setBatchSize] = useState(8);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultSummary, setResultSummary] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!checkpointId) return;
    setBusy(true);
    setError(null);
    setResultSummary(null);
    try {
      const row = await createEvaluation({
        checkpoint_id: checkpointId,
        dataset: "tinystories-val",
        run: true,
        configuration: { device, batch_size: batchSize },
      });
      const val = row.metrics && typeof row.metrics.val_bpb === "number"
        ? row.metrics.val_bpb
        : null;
      const err =
        row.metrics && typeof row.metrics.error === "string"
          ? row.metrics.error
          : null;
      setResultSummary(
        row.status === "completed" && val != null
          ? `Completed — val_bpb ${val.toFixed(6)}`
          : `Status ${row.status}${err ? `: ${err}` : ""}`
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  if (checkpoints.length === 0) {
    return (
      <p className="rounded-lg border border-line bg-panel px-4 py-6 text-sm text-mute">
        Register an experiment with a checkpoint first, then return here.
      </p>
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-4 rounded-lg border border-line bg-panel p-5"
    >
      <div>
        <label className="block text-xs font-medium uppercase tracking-wide text-mute">
          Checkpoint
        </label>
        <select
          className="mt-1 w-full rounded-md border border-line bg-paper px-3 py-2 font-mono text-sm"
          value={checkpointId}
          onChange={(e) => setCheckpointId(e.target.value)}
        >
          {checkpoints.map((c) => {
            const name =
              c.checkpoint_path.split(/[/\\]/).pop() ?? c.checkpoint_path;
            return (
              <option key={c.id} value={c.id}>
                {name}
              </option>
            );
          })}
        </select>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-mute">
            Device
          </label>
          <select
            className="mt-1 w-full rounded-md border border-line bg-paper px-3 py-2 text-sm"
            value={device}
            onChange={(e) => setDevice(e.target.value)}
          >
            <option value="cpu">cpu</option>
            <option value="cuda">cuda</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-mute">
            Batch size
          </label>
          <input
            type="number"
            min={1}
            max={64}
            className="mt-1 w-full rounded-md border border-line bg-paper px-3 py-2 font-mono text-sm"
            value={batchSize}
            onChange={(e) => setBatchSize(Number(e.target.value) || 8)}
          />
        </div>
      </div>

      <p className="text-xs text-mute">
        Runs <span className="font-mono">training/eval_checkpoint.py</span> when
        the .pt file is reachable locally. Otherwise the row is marked failed —
        you can still register Colab metrics via API with{" "}
        <span className="font-mono">run=false</span>.
      </p>

      <button
        type="submit"
        disabled={busy || !checkpointId}
        className="rounded-md bg-ink px-4 py-2 text-sm text-paper disabled:opacity-50"
      >
        {busy ? "Evaluating…" : "Run evaluation"}
      </button>

      {error ? (
        <p className="text-sm text-danger">{error}</p>
      ) : null}
      {resultSummary ? (
        <p className="font-mono text-sm text-accent-ink">{resultSummary}</p>
      ) : null}
    </form>
  );
}
