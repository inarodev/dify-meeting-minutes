import { z } from "zod";
import { validDate } from "@/lib/dates";
import { checkUpload } from "@/lib/upload-check";
import { workflowResultSchema } from "@/schemas/minutes";

// 議事録を作るとき、画面とRoute Handler（src/app/api/minutes/route.ts）のあいだで送るもの

export const stageKeySchema = z.enum([
  "upload",
  "read",
  "speakers",
  "classify",
  "write",
  "finish",
]);

export type StageKey = z.infer<typeof stageKeySchema>;

/** 画面とRoute Handlerのあいだで送るイベント（1行に1つのJSON） */
export const progressEventSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("stage"), stage: stageKeySchema }),
  z.object({
    type: z.literal("retry"),
    stage: stageKeySchema,
    message: z.string(),
  }),
  z.object({
    type: z.literal("result"),
    result: workflowResultSchema,
    seconds: z.number(),
  }),
  z.object({ type: z.literal("error"), message: z.string() }),
]);

export type ProgressEvent = z.infer<typeof progressEventSchema>;

/** Route Handlerが、ストリームを始める前に返すエラー */
export const apiErrorSchema = z.object({ error: z.string().optional() });

/** 議事録を作るときに、画面から送るもの */
export const minutesRequestSchema = z.object({
  file: z
    .instanceof(File, { error: "ファイルが届いていません" })
    .superRefine((file, ctx) => {
      const problem = checkUpload(file.name, file.size);
      if (problem) ctx.addIssue({ code: "custom", message: problem });
    }),
  meeting_date: z
    .string()
    .default("")
    .refine(
      (date) => date === "" || validDate(date),
      "会議の日付が正しくありません（2000年〜2099年の日付を入れてください）",
    ),
  glossary: z.string().default(""),
});
