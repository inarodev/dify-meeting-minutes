import { CheckboxField } from "@/components/ui/checkbox-field";
import type { RegisterOptions } from "@/schemas/minutes";

type Props = {
  options: RegisterOptions;
  onChange: (options: RegisterOptions) => void;
  hint?: string;
};

export function RegisterOptionsField({ options, onChange, hint }: Props) {
  return (
    <fieldset>
      <legend className="pb-2 font-bold">登録するときに</legend>
      <div className="flex flex-col gap-2">
        <CheckboxField
          name="calendar"
          label="Googleカレンダーに期限を登録する"
          checked={options.calendar}
          onChange={(e) => onChange({ ...options, calendar: e.target.checked })}
        />
        <CheckboxField
          name="email"
          label="担当者にメールで通知する"
          checked={options.email}
          onChange={(e) => onChange({ ...options, email: e.target.checked })}
        />
        {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      </div>
    </fieldset>
  );
}
