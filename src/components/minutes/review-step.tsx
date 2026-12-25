import { type SubmitEvent, startTransition, useActionState } from "react";
import { registerMinutesAction } from "@/actions/minutes";
import { MeetingFields } from "@/components/minutes/meeting-fields";
import { MinutesPreview } from "@/components/minutes/minutes-preview";
import { RegisterFields } from "@/components/minutes/register-fields";
import { ReviewNotice } from "@/components/minutes/review-notice";
import { TodoList } from "@/components/minutes/todo-list";
import { PageColumns } from "@/components/layout/page-columns";
import { PageHeading } from "@/components/layout/page-heading";
import { Card, CardContent } from "@/components/ui/card";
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
import type { ReviewMeta } from "@/types/minutes";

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
    <div className="flex flex-col gap-6">
      <PageHeading title="確認して、登録します">
        <p className="tabular-nums">
          {meta.fileName}・{meta.seconds}秒で作成
        </p>
      </PageHeading>
      <PageColumns
        aside={
          <>
            <ReviewNotice
              undecidedCount={draft.todos.filter(isUndecided).length}
              reviewCount={reviewItems(draft).length}
            />
            <Card>
              <CardContent>
                <form
                  action={formAction}
                  onSubmit={handleSubmit}
                  className="flex flex-col gap-5"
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
              </CardContent>
            </Card>
          </>
        }
      >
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
        <MinutesPreview
          markdown={renderMinutes(draft)}
          transcript={meta.transcript}
        />
      </PageColumns>
    </div>
  );
}
