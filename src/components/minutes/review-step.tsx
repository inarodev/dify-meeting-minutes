import { type SubmitEvent, startTransition, useActionState } from "react";
import { registerMinutesAction } from "@/actions/minutes";
import { MeetingFields } from "@/components/minutes/meeting-fields";
import { MinutesPreview } from "@/components/minutes/minutes-preview";
import { RegisterFields } from "@/components/minutes/register-fields";
import { TodoList } from "@/components/minutes/todo-list";
import { PageHeading } from "@/components/layout/page-heading";
import { Card } from "@/components/ui/card";
import { Notice } from "@/components/ui/notice";
import { Stamp } from "@/components/minutes/stamp";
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

  // actionだけだと、送信が終わったときにReactがフォームを元の値に戻し、選んだオプションが消える
  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => formAction(formData));
  }

  return (
    <div className="grid gap-8 md:grid-cols-2">
      <div className="flex flex-col gap-6">
        <PageHeading title="確認して、登録します">
          <p className="text-sm text-muted-foreground tabular-nums">
            {meta.fileName}・{meta.seconds}秒で作成
          </p>
        </PageHeading>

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
        <Card>
          <form
            action={formAction}
            onSubmit={handleSubmit}
            className="flex flex-col gap-4"
          >
            <RegisterFields
              draft={draft}
              sourceFile={meta.fileName}
              options={options}
              gasReady={gasReady}
              error={error?.message}
              isPending={isPending}
              onOptionsChange={onOptionsChange}
              onDiscard={onDiscard}
            />
          </form>
        </Card>
      </div>

      <MinutesPreview
        markdown={renderMinutes(draft)}
        reviewCount={reviewItems(draft).length}
        transcript={meta.transcript}
      />
    </div>
  );
}
