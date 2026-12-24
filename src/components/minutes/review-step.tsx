"use client";

import { useActionState } from "react";
import { registerMinutesAction } from "@/actions/minutes";
import { MeetingFields } from "@/components/minutes/meeting-fields";
import { MinutesPreview } from "@/components/minutes/minutes-preview";
import { RegisterForm } from "@/components/minutes/register-form";
import { TodoList } from "@/components/minutes/todo-list";
import { Notice } from "@/components/ui/notice";
import { Stamp } from "@/components/ui/stamp";
import {
  assigneeOptions,
  isUndecided,
  renderMinutes,
  reviewItems,
} from "@/lib/minutes";
import type { Member } from "@/schemas/members";
import type {
  MinutesDraft,
  RegisterOptions,
  RegisterResult,
} from "@/schemas/minutes";
import type { RegisterActionState } from "@/types/action-state";

export type ReviewMeta = {
  fileName: string;
  seconds: number;
  meetingTypeReason?: string | null;
  transcript: string;
};

type Props = {
  draft: MinutesDraft;
  members: Member[];
  meta: ReviewMeta;
  options: RegisterOptions;
  gasReady: boolean;
  onChange: (draft: MinutesDraft) => void;
  onOptionsChange: (options: RegisterOptions) => void;
  onRegistered: (result: RegisterResult) => void;
  onDiscard: () => void;
};

const INITIAL_STATE: RegisterActionState = { status: "idle" };

export function ReviewStep({
  draft,
  members,
  meta,
  options,
  gasReady,
  onChange,
  onOptionsChange,
  onRegistered,
  onDiscard,
}: Props) {
  const [state, formAction, isPending] = useActionState(
    handleRegister,
    INITIAL_STATE,
  );
  const error = state.status === "error" ? state : undefined;
  const undecidedCount = draft.todos.filter(isUndecided).length;

  async function handleRegister(
    _previous: RegisterActionState,
    formData: FormData,
  ): Promise<RegisterActionState> {
    try {
      const result = await registerMinutesAction(formData);
      if (result.status === "success") onRegistered(result.result);
      return result;
    } catch {
      return {
        status: "error",
        message: "通信に失敗しました。もう一度試してください",
      };
    }
  }

  return (
    <div className="grid gap-8 md:grid-cols-2">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold">確認して、登録します</h1>
          <p className="text-sm text-muted-foreground tabular-nums">
            {meta.fileName}・{meta.seconds}秒で作成
          </p>
        </div>

        {undecidedCount > 0 ? (
          <Notice
            variant="warning"
            className="flex flex-wrap items-center gap-2"
          >
            <Stamp className="bg-card">要確認</Stamp>
            担当者か期限が決まっていないToDoが{undecidedCount}
            件あります。わかる範囲で決めてください（未定のまま登録して、あとでタスク表で直すこともできます）
          </Notice>
        ) : (
          <Notice variant="success">
            すべてのToDoに担当者と期限があります
          </Notice>
        )}

        <MeetingFields
          draft={draft}
          meetingTypeReason={meta.meetingTypeReason}
          fieldErrors={error?.fieldErrors ?? {}}
          onChange={onChange}
        />
        <TodoList
          todos={draft.todos}
          assignees={assigneeOptions(members, draft)}
          clientMeeting={draft.meeting_type === "お客さんとの打ち合わせ"}
          fieldErrors={error?.fieldErrors ?? {}}
          onChange={(todos) => onChange({ ...draft, todos })}
        />
        <RegisterForm
          draft={draft}
          sourceFile={meta.fileName}
          options={options}
          gasReady={gasReady}
          error={error?.message}
          isPending={isPending}
          formAction={formAction}
          onOptionsChange={onOptionsChange}
          onDiscard={onDiscard}
        />
      </div>

      <MinutesPreview
        markdown={renderMinutes(draft)}
        reviewCount={reviewItems(draft).length}
        transcript={meta.transcript}
      />
    </div>
  );
}
