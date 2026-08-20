"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createInference } from "@/lib/api";
import type { CheckpointListItem } from "@/lib/types";

export function InferenceForm({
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
  const [prompt, setPrompt] = useState("Once upon a time");
  const [maxNewTokens, setMaxNewTokens] = useState(64);
  const [temperature, setTemperature] = useState(0.8);
  const [topK, setTopK] = useState(50);
  const [device, setDevice] = useState("cpu");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [output, setOutput] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!checkpointId || !prompt.trim()) return;
    setBusy(true);
    setError(null);
    setOutput(null);
    try {
      const row = await createInference({
        checkpoint_id: checkpointId,
        prompt: prompt.trim(),
        run: true,
        generation_params: {
          max_new_tokens: maxNewTokens,
          temperature,
          top_k: topK,
          device,
        },
      });
      setOutput(row.output_text ?? "");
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

      <div>
        <label className="block text-xs font-medium uppercase tracking-wide text-mute">
          Prompt
        </label>
        <textarea
          rows={3}
          className="mt-1 w-full rounded-md border border-line bg-paper px-3 py-2 text-sm"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-mute">
            Max new tokens
          </label>
          <input
            type="number"
            min={1}
            max={512}
            className="mt-1 w-full rounded-md border border-line bg-paper px-3 py-2 font-mono text-sm"
            value={maxNewTokens}
            onChange={(e) => setMaxNewTokens(Number(e.target.value) || 64)}
          />
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-mute">
            Temperature
          </label>
          <input
            type="number"
            min={0.01}
            max={2}
            step={0.05}
            className="mt-1 w-full rounded-md border border-line bg-paper px-3 py-2 font-mono text-sm"
            value={temperature}
            onChange={(e) => setTemperature(Number(e.target.value) || 0.8)}
          />
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-mute">
            Top-k
          </label>
          <input
            type="number"
            min={0}
            max={1024}
            className="mt-1 w-full rounded-md border border-line bg-paper px-3 py-2 font-mono text-sm"
            value={topK}
            onChange={(e) => setTopK(Number(e.target.value) || 0)}
          />
        </div>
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
      </div>

      <button
        type="submit"
        disabled={busy || !checkpointId}
        className="rounded-md bg-ink px-4 py-2 text-sm text-paper disabled:opacity-50"
      >
        {busy ? "Generating…" : "Generate"}
      </button>

      {error ? <p className="text-sm text-danger">{error}</p> : null}

      {output != null ? (
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-mute">
            Output
          </p>
          <pre className="mt-1 whitespace-pre-wrap rounded-md border border-line bg-wash/50 p-3 font-mono text-sm leading-relaxed">
            {output}
          </pre>
        </div>
      ) : null}
    </form>
  );
}
