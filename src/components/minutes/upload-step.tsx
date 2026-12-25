import { type SubmitEvent, useId, useState } from "react";
import { PageHeading } from "@/components/layout/page-heading";
import { DescriptionList } from "@/components/minutes/description-list";
import { FileDropZone } from "@/components/minutes/file-drop-zone";
import { RegisterOptionsField } from "@/components/minutes/register-options-field";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Notice } from "@/components/ui/notice";
import { TextareaField } from "@/components/ui/textarea-field";
import { TextField } from "@/components/ui/text-field";
import { DATE_MAX, DATE_MIN } from "@/lib/dates";
import { extensionsOf, FORMAT_GROUPS } from "@/lib/file-formats";
import { checkUpload, MAX_BYTES, mb } from "@/lib/upload-check";
import type { RegisterOptions } from "@/schemas/minutes";

export type UploadInput = {
  file: File | null;
  meetingDate: string;
  glossary: string;
};

type Props = {
  input: UploadInput;
  options: RegisterOptions;
  error?: string;
  onInputChange: (input: UploadInput) => void;
  onOptionsChange: (options: RegisterOptions) => void;
  onStart: () => void;
};

const FORMATS_HELP = [
  ...FORMAT_GROUPS.map((g) => {
    const exts = extensionsOf(g).join("・");
    return { term: g.label, detail: g.note ? `${exts}（${g.note}）` : exts };
  }),
  {
    term: "サイズ",
    detail: `音声は${mb(MAX_BYTES.audio)}、ほかは${mb(MAX_BYTES.document)}まで`,
  },
];

export function UploadStep({
  input,
  options,
  error,
  onInputChange,
  onOptionsChange,
  onStart,
}: Props) {
  const [problem, setProblem] = useState<string | null>(null);
  const helpId = useId();
  const errorId = useId();
  const message = problem ?? error;

  function handleChoose(next: File | undefined) {
    if (!next) return;
    const nextProblem = checkUpload(next.name, next.size);
    setProblem(nextProblem);
    onInputChange({ ...input, file: nextProblem ? null : next });
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (input.file) onStart();
  }

  return (
    <form
      className="grid gap-8 md:grid-cols-[1fr_20rem]"
      onSubmit={handleSubmit}
    >
      <div className="flex flex-col gap-6">
        <PageHeading title="会議のファイルから、議事録とToDoを作ります">
          <p className="text-muted-foreground">
            AIが議事録の下書きとToDoを作ります。担当者や期限が決まっていないものは、確認してから登録します。
          </p>
        </PageHeading>
        <FileDropZone
          file={input.file}
          invalid={Boolean(problem)}
          describedBy={message ? `${helpId} ${errorId}` : helpId}
          onChoose={handleChoose}
        />
        {message && (
          <Notice variant="error" id={errorId} role="alert">
            {message}
          </Notice>
        )}
        <DescriptionList id={helpId} items={FORMATS_HELP} />
      </div>

      <Card className="flex flex-col gap-6 md:self-start">
        <TextField
          label="会議の日付"
          type="date"
          required
          min={DATE_MIN}
          max={DATE_MAX}
          value={input.meetingDate}
          onChange={(e) =>
            onInputChange({ ...input, meetingDate: e.target.value })
          }
          className="tabular-nums"
          hint="「来週の金曜まで」などの期限は、この日を基準に日付にします"
        />
        <TextareaField
          label="用語・参加者のメモ"
          optional
          rows={3}
          maxLength={1000}
          value={input.glossary}
          onChange={(e) =>
            onInputChange({ ...input, glossary: e.target.value })
          }
          placeholder="例：株式会社サンプル物産の佐々木さん、中村さん"
          hint="社外の参加者・社名・製品名を書いておくと、AIが名前を聞き違えにくくなります"
        />
        <RegisterOptionsField
          options={options}
          onChange={onOptionsChange}
          hint="担当者と期限がそろったToDoだけが対象です。あとでタスク表で決めたものも、その時点で登録・通知します"
        />
        <Button type="submit" disabled={!input.file} className="w-full">
          議事録を作る
        </Button>
      </Card>
    </form>
  );
}
