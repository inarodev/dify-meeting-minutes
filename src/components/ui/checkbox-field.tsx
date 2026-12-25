import { type ComponentProps, useId } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldLabel } from "@/components/ui/field";

type Props = Omit<ComponentProps<typeof Checkbox>, "id" | "className"> & {
  label: string;
};

export function CheckboxField({ label, ...props }: Props) {
  const id = useId();

  return (
    <Field orientation="horizontal">
      <Checkbox id={id} {...props} />
      <FieldLabel htmlFor={id} className="font-normal">
        {label}
      </FieldLabel>
    </Field>
  );
}
