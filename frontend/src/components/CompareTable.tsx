import Link from "next/link";
import type { ExperimentDetail } from "@/lib/types";
import {
  formatDuration,
  formatParams,
  formatValBpb,
  shortCommit,
} from "@/lib/format";
import { configValue, tokensPerSecond } from "@/lib/stats";

type Row = {
  label: string;
  key: (d: ExperimentDetail) => string;
  render: (d: ExperimentDetail) => React.ReactNode;
};

const ROWS: Row[] = [
  { label: "Status", key: (d) => d.status, render: (d) => d.status },
  {
    label: "val_bpb",
    key: (d) => String(d.val_bpb ?? ""),
    render: (d) => (
      <span className="font-mono tabular-nums">{formatValBpb(d.val_bpb)}</span>
    ),
  },
  {
    label: "Duration",
    key: (d) => String(d.duration_seconds ?? ""),
    render: (d) => formatDuration(d.duration_seconds),
  },
  {
    label: "Throughput",
    key: (d) => String(tokensPerSecond(d) ?? ""),
    render: (d) => {
      const tps = tokensPerSecond(d);
      return tps == null ? (
        "—"
      ) : (
        <span className="font-mono tabular-nums">
          {Math.round(tps).toLocaleString()} tok/s
        </span>
      );
    },
  },
  {
    label: "Params",
    key: (d) => String(d.num_params ?? ""),
    render: (d) => (
      <span className="font-mono">{formatParams(d.num_params)}</span>
    ),
  },
  {
    label: "Depth",
    key: (d) => String(d.depth ?? ""),
    render: (d) => <span className="font-mono">{d.depth ?? "—"}</span>,
  },
  {
    label: "Max seq",
    key: (d) => String(d.max_seq_len ?? ""),
    render: (d) => <span className="font-mono">{d.max_seq_len ?? "—"}</span>,
  },
  {
    label: "Vocab",
    key: (d) => String(d.vocab_size ?? ""),
    render: (d) => <span className="font-mono">{d.vocab_size ?? "—"}</span>,
  },
  {
    label: "Window",
    key: (d) => d.window_pattern ?? "",
    render: (d) => (
      <span className="font-mono">{d.window_pattern ?? "—"}</span>
    ),
  },
  {
    label: "Batch (device)",
    key: (d) => configValue(d, "device_batch_size"),
    render: (d) => (
      <span className="font-mono">{configValue(d, "device_batch_size")}</span>
    ),
  },
  {
    label: "Batch (total)",
    key: (d) => configValue(d, "total_batch_size"),
    render: (d) => (
      <span className="font-mono">{configValue(d, "total_batch_size")}</span>
    ),
  },
  {
    label: "Attention",
    key: (d) => configValue(d, "attention_backend"),
    render: (d) => (
      <span className="font-mono">{configValue(d, "attention_backend")}</span>
    ),
  },
  {
    label: "Git",
    key: (d) => `${d.git_commit ?? ""}:${d.git_dirty ? 1 : 0}`,
    render: (d) => (
      <span className="font-mono">
        {shortCommit(d.git_commit)}
        {d.git_dirty ? "*" : ""}
      </span>
    ),
  },
  {
    label: "Checkpoint",
    key: (d) => d.checkpoint_path ?? "",
    render: (d) => (
      <span className="font-mono text-[11px] break-all">
        {d.checkpoint_path ?? "—"}
      </span>
    ),
  },
];

export function CompareTable({ details }: { details: ExperimentDetail[] }) {
  if (details.length < 2) {
    return (
      <div className="rounded-lg border border-dashed border-line bg-panel px-4 py-10 text-center text-sm text-mute">
        Select at least two experiments above to see a side-by-side comparison.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-line bg-panel shadow-sm">
      <table className="min-w-full text-left text-sm">
        <thead className="border-b border-line bg-wash font-mono text-[11px] uppercase tracking-[0.12em] text-mute">
          <tr>
            <th className="sticky left-0 z-10 bg-wash px-4 py-3 font-medium">
              Field
            </th>
            {details.map((d) => (
              <th
                key={d.id}
                className="px-4 py-3 font-medium normal-case tracking-normal"
              >
                <Link
                  href={`/experiments/${encodeURIComponent(d.experiment_id)}`}
                  className="text-accent-ink hover:underline"
                >
                  {d.experiment_id}
                </Link>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ROWS.map((row) => {
            const keys = details.map((d) => row.key(d));
            const diff = new Set(keys).size > 1;
            return (
              <tr
                key={row.label}
                className={`border-b border-line/70 last:border-0 ${
                  diff ? "bg-accent/5" : ""
                }`}
              >
                <th className="sticky left-0 z-10 bg-panel px-4 py-2.5 text-left font-mono text-[11px] uppercase tracking-[0.12em] text-mute">
                  {row.label}
                  {diff ? (
                    <span className="ml-2 normal-case tracking-normal text-accent-ink">
                      ≠
                    </span>
                  ) : null}
                </th>
                {details.map((d) => (
                  <td key={d.id} className="px-4 py-2.5 align-top">
                    {row.render(d)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
