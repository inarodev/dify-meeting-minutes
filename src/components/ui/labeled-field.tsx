import { type ReactNode, useId } from "react";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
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

/** 入力欄に、ラベル・説明・エラー文を付けて結ぶ */
export function LabeledField({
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

  const control = children({
    id,
    // 標準の入力欄は背景が透けるので、色の付いた面に置いても白くする
    className: cn("rounded-lg bg-card", inline && "w-auto"),
    "aria-invalid": Boolean(error),
    "aria-describedby": describedBy.length ? describedBy.join(" ") : undefined,
  });
  const messages = (
    <>
      {hint && <FieldDescription id={hintId}>{hint}</FieldDescription>}
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </>
  );

  if (inline) {
    return (
      <div className="flex flex-col gap-1">
        <Field
          orientation="horizontal"
          data-invalid={Boolean(error)}
          className="w-auto"
        >
          <FieldLabel
            htmlFor={id}
            className="gap-0 font-normal whitespace-nowrap text-muted-foreground"
          >
            {label}
          </FieldLabel>
          {control}
          {after}
        </Field>
        {messages}
      </div>
    );
  }

  return (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel htmlFor={id} className={cn(labelHidden && "sr-only")}>
        {label}
        {optional && (
          <span className="font-normal text-muted-foreground">任意</span>
        )}
      </FieldLabel>
      {control}
      {messages}
    </Field>
  );
}
