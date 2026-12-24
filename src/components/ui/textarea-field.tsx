import type { ComponentProps, ReactNode } from "react";
import { Field } from "@/components/ui/field";

type Props = Omit<ComponentProps<"textarea">, "id" | "className"> & {
  label: ReactNode;
  optional?: boolean;
  hint?: string;
  error?: string;
};

export function TextareaField({
  label,
  optional,
  hint,
  error,
  ...props
}: Props) {
  return (
    <Field label={label} optional={optional} hint={hint} error={error}>
      {(control) => <textarea {...props} {...control} />}
    </Field>
  );
}
