import { type SubmitEvent, useId, useState } from "react";
import { PageColumns } from "@/components/layout/page-columns";
import { PageHeading } from "@/components/layout/page-heading";
import { DescriptionList } from "@/components/minutes/description-list";
import { FileDropZone } from "@/components/minutes/file-drop-zone";
import { MeetingInfoFields } from "@/components/minutes/meeting-info-fields";
import { RegisterOptionsField } from "@/components/minutes/register-options-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { extensionsOf, FORMAT_GROUPS } from "@/lib/file-formats";
import { checkUpload, MAX_BYTES, mb } from "@/lib/upload-check";
import type { RegisterOptions } from "@/schemas/minutes";
import type { UploadInput } from "@/types/minutes";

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
    <form className="flex flex-col gap-6" onSubmit={handleSubmit}>
      <PageHeading title="会議のファイルから、議事録とToDoを作ります">
        <p>
          AIが議事録の下書きとToDoを作ります。担当者や期限が決まっていないものは、確認してから登録します。
        </p>
      </PageHeading>
      <PageColumns
        aside={
          <Card>
            <CardContent className="flex flex-col gap-5">
              <MeetingInfoFields input={input} onChange={onInputChange} />
              <RegisterOptionsField
                options={options}
                onChange={onOptionsChange}
                hint="担当者と期限がそろったToDoだけが対象です。あとでタスク表で決めたものも、その時点で登録・通知します"
              />
              <Button type="submit" size="lg" disabled={!input.file}>
                議事録を作る
              </Button>
            </CardContent>
          </Card>
        }
      >
        {/* 仕様書：本物の会議は無料枠のGeminiに流さない */}
        <Alert variant="info" role="note">
          <AlertDescription>
            デモです。架空の会議のファイルだけを使ってください（AIは無料枠のGeminiで、入力が学習に使われることがあります）
          </AlertDescription>
        </Alert>
        <div className="flex flex-col gap-4">
          <FileDropZone
            file={input.file}
            invalid={Boolean(problem)}
            describedBy={message ? `${helpId} ${errorId}` : helpId}
            onChoose={handleChoose}
          />
          {message && (
            <Alert variant="destructive" id={errorId}>
              <AlertDescription>{message}</AlertDescription>
            </Alert>
          )}
          <DescriptionList id={helpId} items={FORMATS_HELP} />
        </div>
      </PageColumns>
    </form>
  );
}
