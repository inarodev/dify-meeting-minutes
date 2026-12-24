"use client";
import { useId, useRef, useState } from "react";
import { formatOf } from "@/lib/file-formats";
import { ACCEPT, checkUpload, DATE_MAX, DATE_MIN } from "@/lib/upload-check";

export type Options = { calendar: boolean; email: boolean };

type Props = {
  today: string;
  options: Options;
  onOptionsChange: (options: Options) => void;
  onStart: (file: File, meetingDate: string, glossary: string) => void;
  error?: string;
};

const FORMATS_HELP = [
  ["音声", "mp3・m4a・wav（50MBまで）"],
  ["テキスト", "txt・md"],
  ["文書", "Word（docx）・PDF（文字を選択できるもの）"],
  ["字幕", "vtt（ZoomやTeamsの文字起こし）"],
] as const;

function size(bytes: number): string {
  return bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)}MB`
    : `${Math.max(1, Math.round(bytes / 1024))}KB`;
}

export function UploadStep({
  today,
  options,
  onOptionsChange,
  onStart,
  error,
}: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [meetingDate, setMeetingDate] = useState(today);
  const [glossary, setGlossary] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const ids = {
    file: useId(),
    date: useId(),
    glossary: useId(),
    glossaryHelp: useId(),
    help: useId(),
    error: useId(),
  };

  function choose(next: File | undefined) {
    if (!next) return;
    const p = checkUpload(next.name, next.size);
    setProblem(p);
    setFile(p ? null : next);
  }

  const message = problem ?? error;

  return (
    <form
      className="grid gap-8 lg:grid-cols-[1fr_20rem]"
      onSubmit={(e) => {
        e.preventDefault();
        if (file) onStart(file, meetingDate, glossary);
      }}
    >
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">
            会議のファイルから、議事録とToDoを作ります
          </h1>
          <p className="mt-2 text-ink-soft">
            AIが議事録の下書きとToDoを作ります。担当者や期限が決まっていないものは、確認してから登録します。
          </p>
        </div>

        {/* ドラッグ＆ドロップの枠。クリックやキーボードでも選べるよう、中身はファイル選択のラベルにする */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            choose(e.dataTransfer.files[0]);
          }}
          className={`rounded-lg border-2 border-dashed p-8 text-center transition-colors ${
            dragging
              ? "border-pine bg-pine-pale"
              : "border-line-strong bg-surface"
          }`}
        >
          <input
            ref={inputRef}
            id={ids.file}
            type="file"
            accept={ACCEPT}
            className="sr-only"
            aria-describedby={`${ids.help}${message ? ` ${ids.error}` : ""}`}
            onChange={(e) => choose(e.target.files?.[0])}
          />
          {file ? (
            <div className="space-y-2">
              <p className="text-sm text-ink-soft">選んだファイル</p>
              <p className="text-lg font-bold break-all">{file.name}</p>
              <p className="tabular text-sm text-ink-soft">
                {formatOf(file.name)?.label}・{size(file.size)}
              </p>
              <label
                htmlFor={ids.file}
                className="inline-block cursor-pointer text-sm text-pine underline underline-offset-4"
              >
                別のファイルを選ぶ
              </label>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-lg font-bold">ここにファイルをドラッグ</p>
              <p className="text-sm text-ink-soft">または</p>
              <label
                htmlFor={ids.file}
                className="inline-block cursor-pointer rounded-md border border-pine px-4 py-2 font-bold text-pine hover:bg-pine-pale"
              >
                ファイルを選ぶ
              </label>
            </div>
          )}
        </div>
        {message && (
          <p
            id={ids.error}
            role="alert"
            className="rounded-md border border-shu bg-shu-pale px-4 py-3 text-sm text-shu-deep"
          >
            {message}
          </p>
        )}

        <dl
          id={ids.help}
          className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm"
        >
          {FORMATS_HELP.map(([kind, text]) => (
            <div key={kind} className="contents">
              <dt className="font-bold text-ink-soft">{kind}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="space-y-6 rounded-lg border border-line bg-surface p-5 lg:self-start">
        <div>
          <label htmlFor={ids.date} className="block font-bold">
            会議の日付
          </label>
          <input
            id={ids.date}
            type="date"
            required
            min={DATE_MIN}
            max={DATE_MAX}
            value={meetingDate}
            onChange={(e) => setMeetingDate(e.target.value)}
            className="tabular mt-2 w-full rounded-md border border-line-strong px-3 py-2"
          />
          <p className="mt-1 text-sm text-ink-soft">
            「来週の金曜まで」などの期限は、この日を基準に日付にします
          </p>
        </div>

        <div>
          <label htmlFor={ids.glossary} className="block font-bold">
            用語・参加者のメモ
            <span className="ml-2 text-sm font-normal text-ink-soft">任意</span>
          </label>
          <textarea
            id={ids.glossary}
            rows={3}
            maxLength={1000}
            value={glossary}
            onChange={(e) => setGlossary(e.target.value)}
            placeholder={"例：株式会社サンプル物産の佐々木さん、中村さん"}
            aria-describedby={ids.glossaryHelp}
            className="mt-2 w-full rounded-md border border-line-strong px-3 py-2"
          />
          <p id={ids.glossaryHelp} className="mt-1 text-sm text-ink-soft">
            社外の参加者・社名・製品名を書いておくと、AIが名前を聞き違えにくくなります
          </p>
        </div>

        <fieldset>
          <legend className="font-bold">登録するときに</legend>
          <div className="mt-2 space-y-2">
            <label className="flex gap-2">
              <input
                type="checkbox"
                className="mt-1.5 size-4 accent-pine"
                checked={options.calendar}
                onChange={(e) =>
                  onOptionsChange({ ...options, calendar: e.target.checked })
                }
              />
              <span>Googleカレンダーに期限を登録する</span>
            </label>
            <label className="flex gap-2">
              <input
                type="checkbox"
                className="mt-1.5 size-4 accent-pine"
                checked={options.email}
                onChange={(e) =>
                  onOptionsChange({ ...options, email: e.target.checked })
                }
              />
              <span>担当者にメールで通知する</span>
            </label>
          </div>
          <p className="mt-2 text-sm text-ink-soft">
            担当者と期限がそろったToDoだけが対象です。あとでタスク表で決めたものも、その時点で登録・通知します
          </p>
        </fieldset>

        <button
          type="submit"
          disabled={!file}
          className="w-full rounded-md bg-pine px-4 py-3 font-bold text-white hover:bg-pine-deep disabled:cursor-not-allowed disabled:bg-line-strong"
        >
          議事録を作る
        </button>
      </div>
    </form>
  );
}
