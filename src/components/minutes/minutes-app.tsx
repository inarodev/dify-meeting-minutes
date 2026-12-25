"use client";

// 1画面の流れ：ファイルを選ぶ → AIが作る（進み具合）→ 確認・修正 → 登録
import { useEffect, useRef, useState } from "react";
import { Container } from "@/components/layout/container";
import { DoneStep } from "@/components/minutes/done-step";
import { ProgressStep } from "@/components/minutes/progress-step";
import { ReviewStep } from "@/components/minutes/review-step";
import { StepIndicator } from "@/components/minutes/step-indicator";
import { UploadStep } from "@/components/minutes/upload-step";
import { type FileKind, formatOf } from "@/lib/file-formats";
import { draftOf } from "@/lib/minutes";
import { requestMinutes } from "@/lib/request-minutes";
import { errorMessage } from "@/lib/utils";
import type { Member } from "@/schemas/members";
import type {
  MinutesDraft,
  RegisterOptions,
  RegisterResult,
} from "@/schemas/minutes";
import type { StageKey } from "@/schemas/minutes-stream";
import type { ReviewMeta, UploadInput } from "@/types/minutes";

type Phase =
  | { name: "upload"; error?: string }
  | {
      name: "running";
      fileName: string;
      kind: FileKind;
      stage: StageKey;
      retry?: string;
      startedAt: number;
    }
  | { name: "review"; draft: MinutesDraft; meta: ReviewMeta }
  | { name: "done"; title: string; result: RegisterResult };

type Props = {
  members: Member[];
  memberNote?: string;
  gasReady: boolean;
  today: string;
};

const UNREADABLE_MESSAGE =
  "ファイルから文字を読み取れませんでした。画像だけのPDF（スキャンしたもの）は読めません。文字を選択できるPDFか、別の形式で試してください";

export function MinutesApp({ members, memberNote, gasReady, today }: Props) {
  const [phase, setPhase] = useState<Phase>({ name: "upload" });
  // 作れなかったときに選び直さなくて済むよう、入力は画面が切り替わっても持っておく
  const [input, setInput] = useState<UploadInput>({
    file: null,
    meetingDate: today,
    glossary: "",
  });
  const [options, setOptions] = useState<RegisterOptions>({
    calendar: true,
    email: true,
  });
  const abortRef = useRef<AbortController | null>(null);

  // 確認・修正の途中でページを閉じようとしたら、ブラウザの確認を出す（直した内容が消えるため）
  useEffect(() => {
    if (phase.name !== "review") return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [phase.name]);

  // 段階が変わったら、画面のいちばん上に戻す（前の段階の途中までスクロールしていることがあるため）
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [phase.name]);

  async function handleStart() {
    const { file, meetingDate, glossary } = input;
    if (!file) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setPhase({
      name: "running",
      fileName: file.name,
      kind: formatOf(file.name)?.kind ?? "document",
      stage: "upload",
      startedAt: Date.now(),
    });

    const form = new FormData();
    form.append("file", file);
    form.append("meeting_date", meetingDate);
    form.append("glossary", glossary);
    try {
      const { result, seconds } = await requestMinutes(
        form,
        controller.signal,
        {
          onStage: (stage) =>
            setPhase((p) =>
              p.name === "running" ? { ...p, stage, retry: undefined } : p,
            ),
          onRetry: (retry) =>
            setPhase((p) => (p.name === "running" ? { ...p, retry } : p)),
        },
      );
      if (result.status === "empty") {
        setPhase({ name: "upload", error: UNREADABLE_MESSAGE });
        return;
      }
      setPhase({
        name: "review",
        draft: draftOf(result),
        meta: {
          fileName: file.name,
          seconds,
          meetingTypeReason: result.meeting_type_reason,
          transcript: result.transcript,
        },
      });
    } catch (error) {
      if (controller.signal.aborted) {
        setPhase({ name: "upload" });
        return;
      }
      setPhase({
        name: "upload",
        error: `議事録を作れませんでした：${errorMessage(error)}`,
      });
    } finally {
      abortRef.current = null;
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <Container>
        <StepIndicator current={phase.name} />
      </Container>
      {phase.name === "upload" && (
        <Container className="flex flex-col gap-6">
          <UploadStep
            input={input}
            options={options}
            error={phase.error}
            onInputChange={setInput}
            onOptionsChange={setOptions}
            onStart={handleStart}
          />
          {memberNote && (
            <p className="text-sm text-muted-foreground">{memberNote}</p>
          )}
        </Container>
      )}
      {phase.name === "running" && (
        <Container className="max-w-202">
          <ProgressStep
            fileName={phase.fileName}
            kind={phase.kind}
            stage={phase.stage}
            retry={phase.retry}
            startedAt={phase.startedAt}
            onCancel={() => abortRef.current?.abort()}
          />
        </Container>
      )}
      {phase.name === "review" && (
        <Container>
          <ReviewStep
            draft={phase.draft}
            members={members}
            meta={phase.meta}
            options={options}
            gasReady={gasReady}
            onChange={(draft) => setPhase({ ...phase, draft })}
            onOptionsChange={setOptions}
            onRegistered={(result) =>
              setPhase({ name: "done", title: phase.draft.title, result })
            }
            onDiscard={() => setPhase({ name: "upload" })}
          />
        </Container>
      )}
      {phase.name === "done" && (
        <Container className="max-w-202">
          <DoneStep
            title={phase.title}
            result={phase.result}
            options={options}
            onNext={() => {
              setInput({ file: null, meetingDate: today, glossary: "" });
              setPhase({ name: "upload" });
            }}
          />
        </Container>
      )}
    </div>
  );
}
