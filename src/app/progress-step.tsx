"use client";
import { useEffect, useState } from "react";
import type { FileKind } from "@/lib/file-formats";
import { type StageKey, stagesFor } from "@/lib/progress";

type Props = {
  fileName: string;
  kind: FileKind;
  stage: StageKey;
  retry?: string;
  startedAt: number;
  onCancel: () => void;
};

export function ProgressStep({
  fileName,
  kind,
  stage,
  retry,
  startedAt,
  onCancel,
}: Props) {
  const stages = stagesFor(kind);
  const currentIndex = Math.max(
    0,
    stages.findIndex((s) => s.key === stage),
  );
  const [now, setNow] = useState(startedAt);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const seconds = Math.max(0, Math.floor((now - startedAt) / 1000));

  return (
    <section aria-labelledby="progress-title" className="mx-auto max-w-xl">
      <h1 id="progress-title" className="text-2xl font-bold">
        議事録を作っています
      </h1>
      <p className="mt-2 break-all text-ink-soft">{fileName}</p>

      <ol
        className="mt-8 space-y-0 rounded-lg border border-line bg-surface p-5"
        aria-live="polite"
      >
        {stages.map((s, i) => {
          const state =
            i < currentIndex
              ? "done"
              : i === currentIndex
                ? "running"
                : "waiting";
          return (
            <li key={s.key} className="flex items-center gap-3 py-2">
              <span
                className="flex size-6 shrink-0 items-center justify-center"
                aria-hidden
              >
                {state === "done" && (
                  <span className="flex size-6 items-center justify-center rounded-full bg-pine text-sm text-white">
                    ✓
                  </span>
                )}
                {state === "running" && (
                  <span className="size-5 animate-spin rounded-full border-2 border-pine-pale border-t-pine" />
                )}
                {state === "waiting" && (
                  <span className="size-4 rounded-full border-2 border-line-strong" />
                )}
              </span>
              <span
                className={
                  state === "running"
                    ? "font-bold"
                    : state === "waiting"
                      ? "text-ink-soft"
                      : ""
                }
              >
                {s.label}
                <span className="sr-only">
                  {state === "done"
                    ? "（完了）"
                    : state === "running"
                      ? "（実行中）"
                      : "（待機中）"}
                </span>
              </span>
            </li>
          );
        })}
      </ol>

      {retry && <p className="mt-4 text-sm text-ink-soft">{retry}</p>}

      <div className="mt-6 flex items-center justify-between gap-4">
        <p className="tabular text-sm text-ink-soft" aria-live="off">
          経過 {Math.floor(seconds / 60)}分
          {String(seconds % 60).padStart(2, "0")}秒
          {kind === "audio" && "（6分の会議の音声で、1〜2分ほどかかります）"}
        </p>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-md border border-line-strong px-4 py-2 text-sm hover:bg-paper"
        >
          中止する
        </button>
      </div>
    </section>
  );
}
