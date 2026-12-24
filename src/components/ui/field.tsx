import { type ReactNode, useId } from "react";
import { cn } from "@/lib/utils";

type ControlProps = {
  id: string;
  className: string;
  "aria-invalid": boolean;
  "aria-describedby": string | undefined;
};

type Props = {
  label: ReactNode;
  // ラベルを入力欄の左に置く（一覧の行の中など）
  inline?: boolean;
  // ラベルは読み上げだけにする（見た目でわかる入力欄）
  labelHidden?: boolean;
  optional?: boolean;
  hint?: string;
  error?: string;
  // 横並びのとき、入力欄の右に置くもの（未定の印など）
  after?: ReactNode;
  children: (control: ControlProps) => ReactNode;
};

export function Field({
  label,
  inline = false,
  labelHidden = false,
  optional = false,
  hint,
  error,
  after,
  children,
}: Props) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint && hintId, error && errorId].filter(Boolean);

  const labelElement = (
    <label
      htmlFor={id}
      className={cn(
        "flex items-baseline gap-2",
        inline ? "text-muted-foreground" : "font-bold",
        labelHidden && "sr-only",
      )}
    >
      {label}
      {optional && (
        <span className="text-sm font-normal text-muted-foreground">任意</span>
      )}
    </label>
  );
  const control = children({
    id,
    className: cn(
      "rounded-md border border-input bg-card aria-invalid:border-destructive",
      inline ? "px-2 py-1" : "w-full px-3 py-2",
    ),
    "aria-invalid": Boolean(error),
    "aria-describedby": describedBy.length ? describedBy.join(" ") : undefined,
  });

  return (
    <div className="flex flex-col gap-1.5">
      {inline ? (
        <div className="flex items-center gap-2">
          {labelElement}
          {control}
          {after}
        </div>
      ) : (
        <>
          {labelElement}
          {control}
        </>
      )}
      {hint && (
        <p id={hintId} className="text-sm text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
