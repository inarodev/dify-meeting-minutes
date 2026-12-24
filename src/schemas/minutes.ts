import { z } from "zod";
import { validDate } from "@/lib/dates";
import { checkUpload } from "@/lib/upload-check";

export const UNDECIDED = "未定";

// Difyの判定（src/dify/workflow.ts）、テンプレート（dify/templates/）、画面、評価で同じ名前を使う
export const meetingTypeSchema = z.enum([
  "社内定例",
  "お客さんとの打ち合わせ",
  "1on1・面談",
  "ブレスト",
  "その他",
]);

export type MeetingType = z.infer<typeof meetingTypeSchema>;

export const ownerSideSchema = z.enum(["自社", "先方"]);

export const todoSchema = z.object({
  task: z.string(),
  // メンバー表のフルネーム、メンバー表にいない人の呼び方、または「未定」
  assignee: z.string(),
  // YYYY-MM-DDか「未定」
  due: z.string(),
  due_text: z.string().default(""),
  topic: z.string().default(""),
  owner_side: ownerSideSchema.default("自社"),
});

export type Todo = z.infer<typeof todoSchema>;

// dify/code/assemble.jsが作る、終了ノードの出力
export const minutesResultSchema = z.object({
  status: z.literal("ok"),
  minutes_markdown: z.string(),
  title: z.string(),
  held_at: z.string(),
  meeting_type: meetingTypeSchema,
  meeting_type_reason: z.string().nullish(),
  participants: z.array(z.string()),
  decisions: z.array(z.string()),
  decisions_summary: z.string(),
  unresolved: z.array(z.string()),
  body: z.string(),
  todos: z.array(todoSchema),
  needs_review: z.array(z.string()),
  reference_date: z.string(),
  transcript: z.string(),
});

export type MinutesResult = z.infer<typeof minutesResultSchema>;

/** 文字を読み取れなかったとき（画像だけのPDFなど） */
export const unreadableResultSchema = z.object({
  status: z.literal("empty"),
  charCount: z.number(),
});

export const workflowResultSchema = z.discriminatedUnion("status", [
  minutesResultSchema,
  unreadableResultSchema,
]);

export type WorkflowResult = z.infer<typeof workflowResultSchema>;

// 読み取れなかったときは終了ノードが別で、出力の名前も別（Difyは、終了ノードどうしで出力の名前が重なるのを許さない）
export const workflowOutputSchema = z.union([
  minutesResultSchema,
  z
    .object({
      read_status: z.literal("empty"),
      read_char_count: z.number().nullish(),
    })
    .transform((r) => ({
      status: "empty" as const,
      charCount: r.read_char_count ?? 0,
    })),
]);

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

/** 画面で直せる議事録の中身 */
export const minutesDraftSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "会議名を入れてください")
    .max(200, "会議名は200文字までにしてください"),
  held_at: z
    .string()
    .regex(
      /^\d{4}-\d{2}-\d{2}( \d{2}:\d{2})?$/,
      "日時は「2026-12-07 10:00」か「2026-12-07」の形で入れてください",
    ),
  meeting_type: meetingTypeSchema,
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
          .min(1, "ToDoの内容を入れてください")
          .max(500, "ToDoの内容は500文字までにしてください"),
        due: z
          .string()
          .refine(
            (due) => due === UNDECIDED || validDate(due),
            "期限の日付が正しくありません（2000年〜2099年）",
          ),
      }),
    )
    .max(50, "ToDoは50件までにしてください"),
});

export type MinutesDraft = z.infer<typeof minutesDraftSchema>;

export const registerOptionsSchema = z.object({
  calendar: z.boolean(),
  email: z.boolean(),
});

export type RegisterOptions = z.infer<typeof registerOptionsSchema>;

const jsonSchema = z.string().transform((text, ctx) => {
  try {
    return JSON.parse(text);
  } catch {
    ctx.issues.push({
      code: "custom",
      message: "送られた内容を読めませんでした",
      input: text,
    });
    return z.NEVER;
  }
});

const checkboxSchema = z
  .literal("on")
  .optional()
  .transform((value) => value === "on");

/** 「登録する」のフォーム。議事録は画面で直した内容をJSONにして送る */
export const registerFormSchema = z.object({
  draft: jsonSchema.pipe(minutesDraftSchema),
  source_file: z.string().max(300),
  calendar: checkboxSchema,
  email: checkboxSchema,
});

/** GASの登録の結果 */
export const registerResultSchema = z.object({
  meetingId: z.string(),
  docUrl: z.string(),
  spreadsheetUrl: z.string(),
  tasks: z.number(),
  calendared: z.number(),
  notified: z.number(),
});

export type RegisterResult = z.infer<typeof registerResultSchema>;
