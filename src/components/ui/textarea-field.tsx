import type { ComponentProps } from "react";
import { LabeledField } from "@/components/ui/labeled-field";
import { Textarea } from "@/components/ui/textarea";

type Props = Omit<ComponentProps<"textarea">, "id" | "className"> &
  Pick<
    ComponentProps<typeof LabeledField>,
    "label" | "optional" | "hint" | "error"
  >;

export function TextareaField({
  label,
  optional,
  hint,
  error,
  ...props
}: Props) {
  return (
    <LabeledField {...{ label, optional, hint, error }}>
      {(control) => <Textarea {...props} {...control} />}
    </LabeledField>
  );
}
