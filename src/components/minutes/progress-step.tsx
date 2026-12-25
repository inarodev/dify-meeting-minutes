import { useEffect, useState } from "react";
import { PageHeading } from "@/components/layout/page-heading";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { FileKind } from "@/lib/file-formats";
import { stagesFor, stepStateOf } from "@/lib/progress";
import type { StepState } from "@/types/progress";
import { cn } from "@/lib/utils";
import type { StageKey } from "@/schemas/minutes-stream";

type Props = {
  fileName: string;
  kind: FileKind;
  stage: StageKey;
  retry?: string;
  startedAt: number;
  onCancel: () => void;
};

const STATE_LABELS: Record<StepState, string> = {
  done: "（完了）",
  current: "（実行中）",
  todo: "（待機中）",
};

const LABEL_STYLES: Record<StepState, string> = {
  done: "",
  current: "font-bold",
  todo: "text-muted-foreground",
};

function StateIcon({ state }: { state: StepState }) {
  if (state === "done") {
    return (
      <span className="flex size-6 items-center justify-center rounded-full bg-primary text-sm text-primary-foreground">
        ✓
      </span>
    );
  }
  if (state === "current") {
    return (
      <span className="size-5 animate-spin rounded-full border-2 border-accent border-t-primary" />
    );
  }
  return <span className="size-4 rounded-full border-2 border-input" />;
}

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
    <div className="flex flex-col gap-6">
      <PageHeading title="議事録を作っています">
        <p className="break-all text-muted-foreground">{fileName}</p>
      </PageHeading>

      <div className="flex flex-col gap-4">
        <Card as="ol" aria-live="polite">
          {stages.map((s, i) => {
            const state = stepStateOf(i, currentIndex);
            return (
              <li key={s.key} className="flex items-center gap-3 py-2">
                <span
                  className="flex size-6 shrink-0 items-center justify-center"
                  aria-hidden="true"
                >
                  <StateIcon state={state} />
                </span>
                <span className={cn(LABEL_STYLES[state])}>
                  {s.label}
                  <span className="sr-only">{STATE_LABELS[state]}</span>
                </span>
              </li>
            );
          })}
        </Card>
        {retry && <p className="text-sm text-muted-foreground">{retry}</p>}
      </div>

      <div className="flex items-center justify-between gap-4">
        <p
          className="text-sm text-muted-foreground tabular-nums"
          aria-live="off"
        >
          経過 {Math.floor(seconds / 60)}分
          {String(seconds % 60).padStart(2, "0")}秒
          {kind === "audio" && "（6分の会議の音声で、1〜2分ほどかかります）"}
        </p>
        <Button variant="outline" size="sm" onClick={onCancel}>
          中止する
        </Button>
      </div>
    </div>
  );
}
