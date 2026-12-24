import { stepStateOf } from "@/lib/progress";
import { cn } from "@/lib/utils";

// 1画面の中で、ファイル → 作成 → 確認・修正 → 登録 と進む
const STEPS = ["ファイルを選ぶ", "AIが作る", "確認・修正", "登録"] as const;

const NUMBER_STYLES = {
  current: "bg-primary text-primary-foreground",
  done: "bg-accent text-primary-strong",
  todo: "border border-input text-muted-foreground",
};

export function StepIndicator({ current }: { current: number }) {
  return (
    <ol className="flex flex-wrap gap-x-3 gap-y-2 text-sm" aria-label="手順">
      {STEPS.map((label, i) => {
        const state = stepStateOf(i, current);
        return (
          <li
            key={label}
            className="flex items-center gap-3"
            aria-current={state === "current" ? "step" : undefined}
          >
            <span className="flex items-center gap-2">
              <span
                className={cn(
                  "flex size-6 items-center justify-center rounded-full text-xs font-bold tabular-nums",
                  NUMBER_STYLES[state],
                )}
              >
                {i + 1}
              </span>
              <span
                className={cn(
                  state === "current" ? "font-bold" : "text-muted-foreground",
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
