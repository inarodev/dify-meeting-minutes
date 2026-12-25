import type { ComponentProps } from "react";
import { LabeledField } from "@/components/ui/labeled-field";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";

type Props = Omit<
  ComponentProps<typeof NativeSelect>,
  "id" | "className" | "children"
> &
  Pick<
    ComponentProps<typeof LabeledField>,
    "label" | "inline" | "error" | "after"
  > & {
    options: readonly string[];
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
    <LabeledField {...{ label, inline, error, after }}>
      {(control) => (
        <NativeSelect {...props} {...control}>
          {options.map((option) => (
            <NativeSelectOption key={option} value={option}>
              {option}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      )}
    </LabeledField>
  );
}
