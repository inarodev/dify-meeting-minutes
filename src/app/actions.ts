"use server";
// 画面の「登録する」から呼ぶ。議事録のMarkdownを作り直し、GASに送る
import { z } from "zod";
import {
  gasConfigFromEnv,
  type RegisterResult,
  registerMeeting,
} from "@/lib/gas";
import { refreshHistory } from "@/lib/history-source";
import { MEETING_TYPES } from "@/lib/meeting-types";
import { decisionsSummary, renderMinutes } from "@/lib/minutes";
import { todoSchema } from "@/lib/minutes-result";
import { validDate } from "@/lib/upload-check";

const inputSchema = z.object({
  draft: z.object({
    title: z.string().trim().min(1, "会議名を入れてください").max(200),
    held_at: z
      .string()
      .regex(
        /^\d{4}-\d{2}-\d{2}( \d{2}:\d{2})?$/,
        "日時の形が正しくありません",
      ),
    meeting_type: z.enum(MEETING_TYPES),
    participants: z.array(z.string()).max(50),
    decisions: z.array(z.string()).max(50),
    unresolved: z.array(z.string()).max(50),
    body: z.string().max(60000),
    todos: z
      .array(
        todoSchema.extend({
          task: z
            .string()
            .trim()
            .min(1, "ToDoの内容が空の行があります")
            .max(500),
          due: z
            .string()
            .refine(
              (d) => d === "未定" || validDate(d),
              "期限の日付が正しくありません（2000年〜2099年）",
            ),
        }),
      )
      .max(50),
  }),
  options: z.object({ calendar: z.boolean(), email: z.boolean() }),
  sourceFile: z.string().max(300),
});

export type RegisterRequest = z.input<typeof inputSchema>;
export type RegisterResponse =
  { ok: true; result: RegisterResult } | { ok: false; error: string };

export async function register(
  request: RegisterRequest,
): Promise<RegisterResponse> {
  const parsed = inputSchema.safeParse(request);
  if (!parsed.success)
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "入力が正しくありません",
    };
  const { draft, options, sourceFile } = parsed.data;
  try {
    const result = await registerMeeting(gasConfigFromEnv(), {
      meeting: {
        title: draft.title,
        held_at: draft.held_at,
        meeting_type: draft.meeting_type,
        participants: draft.participants,
        decisions_summary: decisionsSummary(draft.decisions),
        minutes_markdown: renderMinutes(draft),
        source_file: sourceFile,
      },
      todos: draft.todos,
      options,
    });
    // 次に「これまでの議事録」を開いたとき、すぐ新しい一覧を出せるよう、裏で読み直しておく
    refreshHistory();
    return { ok: true, result };
  } catch (error) {
    return { ok: false, error: (error as Error).message };
  }
}
