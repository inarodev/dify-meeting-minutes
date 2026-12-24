// 画面の上の「いまどこか」。1画面の中で、ファイル → 作成 → 確認・修正 → 登録 と進む
const STEPS = ["ファイルを選ぶ", "AIが作る", "確認・修正", "登録"] as const;

export function StepIndicator({ current }: { current: 0 | 1 | 2 | 3 }) {
  return (
    <ol
      className="mb-8 flex flex-wrap gap-x-2 gap-y-2 text-sm"
      aria-label="手順"
    >
      {STEPS.map((label, i) => {
        const state = i < current ? "done" : i === current ? "current" : "todo";
        return (
          <li
            key={label}
            className="flex items-center gap-2"
            aria-current={state === "current" ? "step" : undefined}
          >
            <span
              className={`tabular flex size-6 items-center justify-center rounded-full text-xs font-bold ${
                state === "current"
                  ? "bg-pine text-white"
                  : state === "done"
                    ? "bg-pine-pale text-pine-deep"
                    : "border border-line-strong text-ink-soft"
              }`}
            >
              {i + 1}
            </span>
            <span
              className={state === "current" ? "font-bold" : "text-ink-soft"}
            >
              {label}
            </span>
            {i < STEPS.length - 1 && (
              <span className="mx-1 h-px w-6 bg-line-strong" aria-hidden />
            )}
          </li>
        );
      })}
    </ol>
  );
}
