import { Card, CardContent } from "@/components/ui/card";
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
    <Card>
      {/* 2列の画面ではカードの幅が狭くなるので、画面の幅でなくカードの幅で列の数を決める */}
      <CardContent className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))] gap-4">
        <TextField
          label="会議名"
          className="col-span-full"
          value={draft.title}
          onChange={(e) => onChange({ ...draft, title: e.target.value })}
          error={fieldErrors["draft.title"]}
        />
        <TextField
          label="日時"
          value={draft.held_at}
          placeholder="2026-12-07 10:00"
          onChange={(e) => onChange({ ...draft, held_at: e.target.value })}
          error={fieldErrors["draft.held_at"]}
        />
        <SelectField
          label="会議の種類"
          options={meetingTypeSchema.options.map((type) => ({
            value: type,
            label: type,
          }))}
          value={draft.meeting_type}
          onChange={(e) => {
            const meetingType = meetingTypeSchema.safeParse(e.target.value);
            if (meetingType.success) {
              onChange({ ...draft, meeting_type: meetingType.data });
            }
          }}
        />
        {meetingTypeReason && (
          <p className="col-span-full text-muted-foreground">
            AIの判定の理由：{meetingTypeReason}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
