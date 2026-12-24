import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import { type MinutesDraft, meetingTypeSchema } from "@/schemas/minutes";

type Props = {
  draft: MinutesDraft;
  meetingTypeReason?: string | null;
  fieldErrors: Record<string, string>;
  onChange: (draft: MinutesDraft) => void;
};

export function MeetingFields({
  draft,
  meetingTypeReason,
  fieldErrors,
  onChange,
}: Props) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="md:col-span-2">
        <TextField
          label="会議名"
          value={draft.title}
          onChange={(e) => onChange({ ...draft, title: e.target.value })}
          error={fieldErrors["draft.title"]}
        />
      </div>
      <TextField
        label="日時"
        className="tabular-nums"
        value={draft.held_at}
        placeholder="2026-12-07 10:00"
        onChange={(e) => onChange({ ...draft, held_at: e.target.value })}
        error={fieldErrors["draft.held_at"]}
      />
      <SelectField
        label="会議の種類"
        options={meetingTypeSchema.options}
        value={draft.meeting_type}
        onChange={(e) => {
          const meetingType = meetingTypeSchema.safeParse(e.target.value);
          if (meetingType.success) {
            onChange({ ...draft, meeting_type: meetingType.data });
          }
        }}
      />
      {meetingTypeReason && (
        <p className="text-sm text-muted-foreground md:col-span-2">
          AIの判定の理由：{meetingTypeReason}
        </p>
      )}
    </div>
  );
}
