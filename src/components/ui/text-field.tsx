import type { ComponentProps, ReactNode } from "react";
import { Field } from "@/components/ui/field";
import { cn } from "@/lib/utils";

type Props = Omit<ComponentProps<"input">, "id"> & {
  label: ReactNode;
  inline?: boolean;
  labelHidden?: boolean;
  optional?: boolean;
  hint?: string;
  error?: string;
  after?: ReactNode;
};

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
    <Field
      label={label}
      inline={inline}
      labelHidden={labelHidden}
      optional={optional}
      hint={hint}
      error={error}
      after={after}
    >
      {(control) => (
        <input
          {...props}
          {...control}
          className={cn(control.className, className)}
        />
      )}
    </Field>
  );
}
