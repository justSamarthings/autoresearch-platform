"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { uploadCheckpointFile } from "@/lib/api";

export function CheckpointUploadButton({
  checkpointId,
  fileAvailable,
}: {
  checkpointId: string;
  fileAvailable?: boolean;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setMessage(null);
    try {
      const row = await uploadCheckpointFile(checkpointId, file);
      setMessage(
        row.file_available
          ? `Stored ${row.checkpoint_path.split(/[/\\]/).pop()}`
          : "Uploaded"
      );
      router.refresh();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <input
        ref={inputRef}
        type="file"
        accept=".pt,application/octet-stream"
        className="hidden"
        onChange={(e) => onFile(e.target.files?.[0])}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        className="text-left text-accent-ink underline-offset-2 hover:underline disabled:opacity-50"
      >
        {busy ? "Uploading…" : fileAvailable ? "Replace .pt" : "Upload .pt"}
      </button>
      {message ? (
        <span className="max-w-[12rem] truncate font-mono text-[10px] text-mute">
          {message}
        </span>
      ) : null}
    </div>
  );
}
