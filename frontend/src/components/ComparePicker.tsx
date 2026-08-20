"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import type { ExperimentSummary } from "@/lib/types";
import { formatTimestamp, formatValBpb, shortCommit } from "@/lib/format";

export function ComparePicker({
  experiments,
  selectedIds,
}: {
  experiments: ExperimentSummary[];
  selectedIds: string[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [local, setLocal] = useState<string[]>(selectedIds);

  useEffect(() => {
    setLocal(selectedIds);
  }, [selectedIds]);

  const selectedSet = useMemo(() => new Set(local), [local]);

  const apply = useCallback(
    (next: string[]) => {
      setLocal(next);
      const qs = next.length
        ? `?ids=${next.map(encodeURIComponent).join(",")}`
        : "";
      startTransition(() => {
        router.push(`/compare${qs}`);
      });
    },
    [router]
  );

  function toggle(id: string) {
    if (selectedSet.has(id)) {
      apply(local.filter((x) => x !== id));
    } else {
      apply([...local, id]);
    }
  }

  return (
    <div className="rounded-lg border border-line bg-panel shadow-sm">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <p className="text-sm text-mute">
          Select two or more experiments to compare
          {pending ? " · updating…" : ""}
        </p>
        {local.length > 0 ? (
          <button
            type="button"
            onClick={() => apply([])}
            className="font-mono text-xs text-mute hover:text-ink"
          >
            clear
          </button>
        ) : null}
      </div>
      <ul className="max-h-72 divide-y divide-line/70 overflow-y-auto">
        {experiments.map((exp) => {
          const checked = selectedSet.has(exp.experiment_id);
          return (
            <li key={exp.id}>
              <label className="flex cursor-pointer items-center gap-3 px-4 py-2.5 hover:bg-wash/80">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggle(exp.experiment_id)}
                  className="rounded border-line"
                />
                <span className="min-w-0 flex-1 font-mono text-sm">
                  {exp.experiment_id}
                </span>
                <span className="font-mono text-xs tabular-nums text-mute">
                  {formatValBpb(exp.val_bpb)}
                </span>
                <span className="hidden font-mono text-xs text-mute sm:inline">
                  {shortCommit(exp.git_commit)}
                </span>
                <span className="hidden text-xs text-mute md:inline">
                  {formatTimestamp(exp.created_at)}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
