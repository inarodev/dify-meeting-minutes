"use client";
// 1画面の流れ：ファイルを選ぶ → AIが作る（進み具合）→ 確認・修正 → 登録
import { useEffect, useRef, useState } from "react";
import { type FileKind, formatOf } from "@/lib/file-formats";
import type { RegisterResult } from "@/lib/gas";
import type { Member } from "@/lib/members";
import type { MinutesDraft } from "@/lib/minutes";
import type { WorkflowResult } from "@/lib/minutes-result";
import { readNdjson } from "@/lib/ndjson";
import type { ProgressEvent, StageKey } from "@/lib/progress";
import { register } from "@/app/actions";
import { DoneStep } from "@/app/done-step";
import { ProgressStep } from "@/app/progress-step";
import { ReviewStep } from "@/app/review-step";
import { StepIndicator } from "@/app/step-indicator";
import { type Options, UploadStep } from "@/app/upload-step";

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
  | {
      name: "review";
      draft: MinutesDraft;
      meta: {
        fileName: string;
        seconds: number;
        meetingTypeReason?: string | null;
        transcript: string;
      };
      registering: boolean;
      error?: string;
    }
  | { name: "done"; title: string; result: RegisterResult };

type Props = {
  members: Member[];
  memberNote?: string;
  gasReady: boolean;
  today: string;
};

const STEP_OF: Record<Phase["name"], 0 | 1 | 2 | 3> = {
  upload: 0,
  running: 1,
  review: 2,
  done: 3,
};

export function MinutesApp({ members, memberNote, gasReady, today }: Props) {
  const [phase, setPhase] = useState<Phase>({ name: "upload" });
  const [options, setOptions] = useState<Options>({
    calendar: true,
    email: true,
  });
  const abortRef = useRef<AbortController | null>(null);

  // 確認・修正の途中でページを閉じようとしたら、ブラウザの確認を出す（直した内容が消えるため）
  useEffect(() => {
    if (phase.name !== "review") return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [phase.name]);

  // 段階が変わったら、画面のいちばん上に戻す（前の段階の途中までスクロールしていることがあるため）
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [phase.name]);

  async function start(file: File, meetingDate: string, glossary: string) {
    const kind = formatOf(file.name)?.kind ?? "document";
    const controller = new AbortController();
    abortRef.current = controller;
    setPhase({
      name: "running",
      fileName: file.name,
      kind,
      stage: "upload",
      startedAt: Date.now(),
    });

    const form = new FormData();
    form.append("file", file);
    form.append("meeting_date", meetingDate);
    form.append("glossary", glossary);
    try {
      const res = await fetch("/api/minutes", {
        method: "POST",
        body: form,
        signal: controller.signal,
      });
      if (!res.ok || !res.body) {
        const json = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(json?.error ?? `サーバーのエラー（${res.status}）`);
      }
      let result: { result: WorkflowResult; seconds: number } | undefined;
      for await (const ev of readNdjson<ProgressEvent>(res.body)) {
        if (ev.type === "stage")
          setPhase((p) =>
            p.name === "running"
              ? { ...p, stage: ev.stage, retry: undefined }
              : p,
          );
        if (ev.type === "retry")
          setPhase((p) =>
            p.name === "running" ? { ...p, retry: ev.message } : p,
          );
        if (ev.type === "error") throw new Error(ev.message);
        if (ev.type === "result")
          result = { result: ev.result as WorkflowResult, seconds: ev.seconds };
      }
      if (!result)
        throw new Error("結果が届きませんでした。もう一度試してください");
      const r = result.result;
      if (r.status === "empty") {
        setPhase({
          name: "upload",
          error:
            "ファイルから文字を読み取れませんでした。画像だけのPDF（スキャンしたもの）は読めません。文字を選択できるPDFか、別の形式で試してください",
        });
        return;
      }
      setPhase({
        name: "review",
        draft: {
          title: r.title,
          held_at: r.held_at,
          meeting_type: r.meeting_type,
          participants: r.participants,
          decisions: r.decisions,
          unresolved: r.unresolved,
          body: r.body,
          todos: r.todos,
        },
        meta: {
          fileName: file.name,
          seconds: result.seconds,
          meetingTypeReason: r.meeting_type_reason,
          transcript: r.transcript,
        },
        registering: false,
      });
    } catch (error) {
      if (controller.signal.aborted) {
        setPhase({ name: "upload" });
        return;
      }
      setPhase({
        name: "upload",
        error: `議事録を作れませんでした：${(error as Error).message}`,
      });
    } finally {
      abortRef.current = null;
    }
  }

  async function submit() {
    if (phase.name !== "review") return;
    setPhase({ ...phase, registering: true, error: undefined });
    const res = await register({
      draft: phase.draft,
      options,
      sourceFile: phase.meta.fileName,
    }).catch((error: Error) => ({
      ok: false as const,
      error: error.message,
    }));
    if (res.ok)
      setPhase({ name: "done", title: phase.draft.title, result: res.result });
    else
      setPhase({
        ...phase,
        registering: false,
        error: `登録できませんでした：${res.error}`,
      });
  }

  return (
    <>
      <StepIndicator current={STEP_OF[phase.name]} />
      {phase.name === "upload" && (
        <>
          <UploadStep
            today={today}
            options={options}
            onOptionsChange={setOptions}
            onStart={start}
            error={phase.error}
          />
          {memberNote && (
            <p className="mt-6 text-sm text-ink-soft">{memberNote}</p>
          )}
        </>
      )}
      {phase.name === "running" && (
        <ProgressStep
          fileName={phase.fileName}
          kind={phase.kind}
          stage={phase.stage}
          retry={phase.retry}
          startedAt={phase.startedAt}
          onCancel={() => abortRef.current?.abort()}
        />
      )}
      {phase.name === "review" && (
        <ReviewStep
          draft={phase.draft}
          onChange={(draft) => setPhase({ ...phase, draft })}
          members={members}
          meta={phase.meta}
          options={options}
          onOptionsChange={setOptions}
          gasReady={gasReady}
          registering={phase.registering}
          error={phase.error}
          onRegister={submit}
          onDiscard={() => setPhase({ name: "upload" })}
        />
      )}
      {phase.name === "done" && (
        <DoneStep
          title={phase.title}
          result={phase.result}
          options={options}
          onNext={() => setPhase({ name: "upload" })}
        />
      )}
    </>
  );
}
