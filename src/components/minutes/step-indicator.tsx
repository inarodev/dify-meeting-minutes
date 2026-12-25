import { stepStateOf } from "@/lib/progress";
import { cn } from "@/lib/utils";

// 1画面の中で、ファイル → 作成 → 確認・修正 → 登録 と進む
export const STEPS = [
  { phase: "upload", label: "ファイルを選ぶ" },
  { phase: "running", label: "AIが作る" },
  { phase: "review", label: "確認・修正" },
  { phase: "done", label: "登録" },
] as const;

export type StepPhase = (typeof STEPS)[number]["phase"];

const NUMBER_STYLES = {
  current: "bg-primary text-primary-foreground",
  done: "bg-accent text-accent-foreground",
  todo: "border border-input text-muted-foreground",
};

export function StepIndicator({ current }: { current: StepPhase }) {
  const currentIndex = STEPS.findIndex((step) => step.phase === current);

  return (
    <ol className="flex flex-wrap gap-x-3 gap-y-2 text-sm" aria-label="手順">
      {STEPS.map(({ phase, label }, i) => {
        const state = stepStateOf(i, currentIndex);
        return (
          <li
            key={phase}
            className="flex items-center gap-3"
            aria-current={state === "current" ? "step" : undefined}
          >
            <span className="flex items-center gap-2">
              <span
                className={cn(
                  "flex size-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums",
                  NUMBER_STYLES[state],
                )}
              >
                {i + 1}
              </span>
              <span
                className={cn(
                  state === "current"
                    ? "font-semibold"
                    : "text-muted-foreground",
                )}
              >
                {label}
              </span>
            </span>
            {i < STEPS.length - 1 && (
              <span className="h-px w-6 bg-input" aria-hidden="true" />
            )}
          </li>
        );
      })}
    </ol>
  );
}
