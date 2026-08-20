import Link from "next/link";
import type { ExperimentSummary } from "@/lib/types";
import { formatValBpb } from "@/lib/format";
import { sortByCreatedAsc } from "@/lib/stats";

export function ProgressChart({ items }: { items: ExperimentSummary[] }) {
  const series = sortByCreatedAsc(items).filter((e) => e.val_bpb != null) as Array<
    ExperimentSummary & { val_bpb: number }
  >;

  if (series.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-line bg-panel px-4 py-10 text-center text-sm text-mute">
        No experiments with val_bpb yet. Register training results to see
        research progress.
      </div>
    );
  }

  const width = 720;
  const height = 280;
  const pad = { top: 24, right: 16, bottom: 48, left: 56 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;

  const vals = series.map((e) => e.val_bpb);
  let ymin = Math.min(...vals);
  let ymax = Math.max(...vals);
  if (ymin === ymax) {
    ymin -= 0.05;
    ymax += 0.05;
  }
  const yPad = (ymax - ymin) * 0.08;
  ymin -= yPad;
  ymax += yPad;

  const xAt = (i: number) =>
    pad.left + (series.length === 1 ? innerW / 2 : (i / (series.length - 1)) * innerW);
  const yAt = (v: number) =>
    pad.top + ((ymax - v) / (ymax - ymin)) * innerH;

  const path = series
    .map((e, i) => `${i === 0 ? "M" : "L"} ${xAt(i).toFixed(1)} ${yAt(e.val_bpb).toFixed(1)}`)
    .join(" ");

  const ticks = 4;
  const yTicks = Array.from({ length: ticks + 1 }, (_, i) => {
    const v = ymin + ((ymax - ymin) * i) / ticks;
    return { v, y: yAt(v) };
  });

  const best = series.reduce((a, b) => (a.val_bpb <= b.val_bpb ? a : b));

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-line bg-panel p-4 shadow-sm">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full"
          role="img"
          aria-label="val_bpb across experiments over time"
        >
          <text
            x={pad.left - 8}
            y={pad.top - 8}
            className="fill-[var(--mute)]"
            fontSize="11"
            textAnchor="start"
            fontFamily="IBM Plex Mono, monospace"
          >
            val_bpb (lower is better)
          </text>
          {yTicks.map((t) => (
            <g key={t.v}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={t.y}
                y2={t.y}
                stroke="var(--line)"
                strokeWidth="1"
              />
              <text
                x={pad.left - 8}
                y={t.y + 4}
                textAnchor="end"
                fontSize="10"
                className="fill-[var(--mute)]"
                fontFamily="IBM Plex Mono, monospace"
              >
                {t.v.toFixed(3)}
              </text>
            </g>
          ))}
          <path
            d={path}
            fill="none"
            stroke="var(--accent)"
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          {series.map((e, i) => {
            const isBest = e.experiment_id === best.experiment_id;
            return (
              <g key={e.id}>
                <circle
                  cx={xAt(i)}
                  cy={yAt(e.val_bpb)}
                  r={isBest ? 5.5 : 4}
                  fill={isBest ? "var(--accent-ink)" : "var(--panel)"}
                  stroke="var(--accent)"
                  strokeWidth="2"
                />
                <text
                  x={xAt(i)}
                  y={height - 14}
                  textAnchor="middle"
                  fontSize="9"
                  className="fill-[var(--mute)]"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {i + 1}
                </text>
              </g>
            );
          })}
        </svg>
        <p className="mt-2 text-xs text-mute">
          Points ordered by created_at. Best:{" "}
          <Link
            href={`/experiments/${encodeURIComponent(best.experiment_id)}`}
            className="font-mono text-accent-ink hover:underline"
          >
            {best.experiment_id}
          </Link>{" "}
          at {formatValBpb(best.val_bpb)}.
        </p>
      </div>

      <div className="overflow-x-auto rounded-lg border border-line bg-panel shadow-sm">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-line bg-wash font-mono text-[11px] uppercase tracking-[0.12em] text-mute">
            <tr>
              <th className="px-4 py-3 font-medium">#</th>
              <th className="px-4 py-3 font-medium">Experiment</th>
              <th className="px-4 py-3 font-medium">val_bpb</th>
              <th className="px-4 py-3 font-medium">Δ best</th>
              <th className="px-4 py-3 font-medium">Parent</th>
              <th className="px-4 py-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {series.map((e, i) => {
              const delta = e.val_bpb - best.val_bpb;
              return (
                <tr
                  key={e.id}
                  className="border-b border-line/70 last:border-0 hover:bg-wash/80"
                >
                  <td className="px-4 py-2.5 font-mono text-mute">{i + 1}</td>
                  <td className="px-4 py-2.5">
                    <Link
                      href={`/experiments/${encodeURIComponent(e.experiment_id)}`}
                      className="font-mono text-accent-ink hover:underline"
                    >
                      {e.experiment_id}
                    </Link>
                  </td>
                  <td className="px-4 py-2.5 font-mono tabular-nums">
                    {formatValBpb(e.val_bpb)}
                  </td>
                  <td className="px-4 py-2.5 font-mono tabular-nums text-mute">
                    {delta === 0 ? "best" : `+${delta.toFixed(6)}`}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-xs text-mute">
                    {e.parent_experiment_id ? (
                      <Link
                        href={`/experiments/${encodeURIComponent(e.parent_experiment_id)}`}
                        className="text-accent-ink hover:underline"
                      >
                        {e.parent_experiment_id}
                      </Link>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-xs uppercase text-mute">
                    {e.status}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
