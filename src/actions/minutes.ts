"use server";

import "server-only";
import { updateTag } from "next/cache";
import { gasConfigFromEnv } from "@/config/env";
import { registerMeeting } from "@/lib/gas";
import { decisionsSummary, renderMinutes } from "@/lib/minutes";
import { errorMessage } from "@/lib/utils";
import { fieldErrorsOf } from "@/lib/zod-errors";
import { HISTORY_TAG } from "@/queries/history";
import { registerFormSchema } from "@/schemas/minutes";
import type { RegisterActionState } from "@/types/action-state";

// 手元で動かすデモなので、権限の確認はしない
export async function registerMinutesAction(
  formData: FormData,
): Promise<RegisterActionState> {
  const parsed = registerFormSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return {
      status: "error",
      message: `入力を直してください：${parsed.error.issues[0]?.message}`,
      fieldErrors: fieldErrorsOf(parsed.error),
    };
  }

  const { draft, source_file, calendar, email } = parsed.data;
  let result;
  try {
    result = await registerMeeting(gasConfigFromEnv(), {
      meeting: {
        title: draft.title,
        held_at: draft.held_at,
        meeting_type: draft.meeting_type,
        participants: draft.participants,
        decisions_summary: decisionsSummary(draft.decisions),
        minutes_markdown: renderMinutes(draft),
        source_file,
      },
      todos: draft.todos,
      options: { calendar, email },
    });
  } catch (error) {
    return {
      status: "error",
      message: `登録できませんでした：${errorMessage(error)}`,
    };
  }

  updateTag(HISTORY_TAG);
  return { status: "success", result };
}
