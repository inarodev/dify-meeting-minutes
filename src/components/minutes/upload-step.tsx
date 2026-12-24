"use client";

import { type SubmitEvent, useId, useState } from "react";
import { FileDropZone } from "@/components/minutes/file-drop-zone";
import { RegisterOptionsField } from "@/components/minutes/register-options-field";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DescriptionList } from "@/components/ui/description-list";
import { Notice } from "@/components/ui/notice";
import { TextareaField } from "@/components/ui/textarea-field";
import { TextField } from "@/components/ui/text-field";
import { DATE_MAX, DATE_MIN } from "@/lib/dates";
import { checkUpload } from "@/lib/upload-check";
import type { RegisterOptions } from "@/schemas/minutes";

type Props = {
  today: string;
  options: RegisterOptions;
  error?: string;
  onOptionsChange: (options: RegisterOptions) => void;
  onStart: (file: File, meetingDate: string, glossary: string) => void;
};

const FORMATS_HELP = [
  { term: "音声", detail: "mp3・m4a・wav（50MBまで）" },
  { term: "テキスト", detail: "txt・md" },
  { term: "文書", detail: "Word（docx）・PDF（文字を選択できるもの）" },
  { term: "字幕", detail: "vtt（ZoomやTeamsの文字起こし）" },
];

export function UploadStep({
  today,
  options,
  error,
  onOptionsChange,
  onStart,
}: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [meetingDate, setMeetingDate] = useState(today);
  const [glossary, setGlossary] = useState("");
  const helpId = useId();
  const errorId = useId();
  const message = problem ?? error;

  function handleChoose(next: File | undefined) {
    if (!next) return;
    const nextProblem = checkUpload(next.name, next.size);
    setProblem(nextProblem);
    setFile(nextProblem ? null : next);
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (file) onStart(file, meetingDate, glossary);
  }

  return (
    <form
      className="grid gap-8 md:grid-cols-[1fr_20rem]"
      onSubmit={handleSubmit}
    >
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold">
            会議のファイルから、議事録とToDoを作ります
          </h1>
          <p className="text-muted-foreground">
            AIが議事録の下書きとToDoを作ります。担当者や期限が決まっていないものは、確認してから登録します。
          </p>
        </div>
        <FileDropZone
          file={file}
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
          value={meetingDate}
          onChange={(e) => setMeetingDate(e.target.value)}
          className="tabular-nums"
          hint="「来週の金曜まで」などの期限は、この日を基準に日付にします"
        />
        <TextareaField
          label="用語・参加者のメモ"
          optional
          rows={3}
          maxLength={1000}
          value={glossary}
          onChange={(e) => setGlossary(e.target.value)}
          placeholder="例：株式会社サンプル物産の佐々木さん、中村さん"
          hint="社外の参加者・社名・製品名を書いておくと、AIが名前を聞き違えにくくなります"
        />
        <RegisterOptionsField
          options={options}
          onChange={onOptionsChange}
          hint="担当者と期限がそろったToDoだけが対象です。あとでタスク表で決めたものも、その時点で登録・通知します"
        />
        <Button type="submit" disabled={!file} className="w-full">
          議事録を作る
        </Button>
      </Card>
    </form>
  );
}
