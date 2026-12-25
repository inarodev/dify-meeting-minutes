import type { ComponentProps } from "react";
import { Input } from "@/components/ui/input";
import { LabeledField } from "@/components/ui/labeled-field";
import { cn } from "@/lib/utils";

type Props = Omit<ComponentProps<"input">, "id"> &
  Omit<ComponentProps<typeof LabeledField>, "children">;

export function TextField({
  label,
  inline,
  labelHidden,
  optional,
  hint,
  error,
  after,
  className,
  ...props
}: Props) {
  return (
    <LabeledField
      {...{ label, inline, labelHidden, optional, hint, error, after }}
    >
      {(control) => (
        <Input
          {...props}
          {...control}
          className={cn(control.className, className)}
        />
      )}
    </LabeledField>
  );
}
