import { useId } from "react";
import { FieldDescription } from "@/components/ui/field";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DATE_MAX, DATE_MIN } from "@/lib/dates";
import type { UploadInput } from "@/types/minutes";

/** 議事録を作るときに、ファイルと一緒に渡す情報（日付とメモ） */
export function MeetingInfoFields({
  input,
  onChange,
}: {
  input: UploadInput;
  onChange: (input: UploadInput) => void;
}) {
  const dateHintId = useId();
  const glossaryHintId = useId();

  return (
    <>
      <FormField label="会議の日付">
        {(control) => (
          <>
            <Input
              {...control}
              type="date"
              required
              min={DATE_MIN}
              max={DATE_MAX}
              aria-describedby={dateHintId}
              value={input.meetingDate}
              onChange={(e) =>
                onChange({ ...input, meetingDate: e.target.value })
              }
            />
            <FieldDescription id={dateHintId}>
              「来週の金曜まで」などの期限は、この日を基準に日付にします
            </FieldDescription>
          </>
        )}
      </FormField>
      <FormField label="用語・参加者のメモ" isOptional>
        {(control) => (
          <>
            <Textarea
              {...control}
              rows={3}
              maxLength={1000}
              aria-describedby={glossaryHintId}
              value={input.glossary}
              onChange={(e) => onChange({ ...input, glossary: e.target.value })}
              placeholder="例：株式会社サンプル物産の佐々木さん、中村さん"
            />
            <FieldDescription id={glossaryHintId}>
              社外の参加者・社名・製品名を書いておくと、AIが名前を聞き違えにくくなります
            </FieldDescription>
          </>
        )}
      </FormField>
    </>
  );
}
