// Difyのワークフローが返す結果（終了ノードの出力）の形。dify/code/assemble.jsが作る
import { z } from "zod";
import { MEETING_TYPES } from "@/lib/meeting-types";

export const UNDECIDED = "未定";

export const todoSchema = z.object({
  task: z.string(),
  // メンバー表のフルネーム、メンバー表にいない人の呼び方、または「未定」
  assignee: z.string(),
  // YYYY-MM-DDか「未定」
  due: z.string(),
  due_text: z.string().default(""),
  topic: z.string().default(""),
  owner_side: z.enum(["自社", "先方"]).default("自社"),
});

export type Todo = z.infer<typeof todoSchema>;

export const minutesResultSchema = z.object({
  status: z.literal("ok"),
  minutes_markdown: z.string(),
  title: z.string(),
  held_at: z.string(),
  meeting_type: z.enum(MEETING_TYPES),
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

/**
 * 文字を読み取れなかったとき（画像だけのPDFなど）の結果。
 * 終了ノードが別なので、出力の名前も別（Difyは終了ノードどうしで出力の名前が重なるのを許さない）
 */
export const unreadableResultSchema = z
  .object({
    read_status: z.literal("empty"),
    read_char_count: z.number().nullish(),
  })
  .transform((r) => ({
    status: "empty" as const,
    charCount: r.read_char_count ?? 0,
  }));

export const workflowResultSchema = z.union([
  minutesResultSchema,
  unreadableResultSchema,
]);

export type WorkflowResult = z.infer<typeof workflowResultSchema>;
