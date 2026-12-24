import type { ComponentProps, ReactNode } from "react";
import { Field } from "@/components/ui/field";

type Props = Omit<ComponentProps<"select">, "id" | "className" | "children"> & {
  label: ReactNode;
  options: readonly string[];
  inline?: boolean;
  error?: string;
  after?: ReactNode;
};

/** 選択肢の値と表示が同じセレクトボックス */
export function SelectField({
  label,
  options,
  inline,
  error,
  after,
  ...props
}: Props) {
  return (
    <Field label={label} inline={inline} error={error} after={after}>
      {(control) => (
        <select {...props} {...control}>
          {options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}
