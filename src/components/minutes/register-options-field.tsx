import { CheckboxField } from "@/components/ui/checkbox-field";
import {
  FieldDescription,
  FieldGroup,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import type { RegisterOptions } from "@/schemas/minutes";

type Props = {
  options: RegisterOptions;
  onChange: (options: RegisterOptions) => void;
  hint?: string;
};

export function RegisterOptionsField({ options, onChange, hint }: Props) {
  return (
    <FieldSet>
      <FieldLegend variant="label">登録するときに</FieldLegend>
      <FieldGroup data-slot="checkbox-group">
        <CheckboxField
          name="calendar"
          label="Googleカレンダーに期限を登録する"
          checked={options.calendar}
          onCheckedChange={(calendar) => onChange({ ...options, calendar })}
        />
        <CheckboxField
          name="email"
          label="担当者にメールで通知する"
          checked={options.email}
          onCheckedChange={(email) => onChange({ ...options, email })}
        />
      </FieldGroup>
      {hint && <FieldDescription>{hint}</FieldDescription>}
    </FieldSet>
  );
}
