// サーバー側だけで使う（URLとシークレットをブラウザに出さないため）。
// GASのウェブアプリはヘッダーを読めないので、共有シークレットは本文のsecretに入れる（gas/webapp.js）
import "server-only";
import type { z } from "zod";
import type { GasConfig } from "@/config/env";
import { gasResponseSchema } from "@/schemas/gas";
import { type History, historySchema } from "@/schemas/history";
import { type Member, membersSchema } from "@/schemas/members";
import {
  type MeetingType,
  type RegisterOptions,
  type RegisterResult,
  registerResultSchema,
  type Todo,
} from "@/schemas/minutes";

async function call<T extends z.ZodType>(
  cfg: GasConfig,
  action: string,
  schema: T,
  payload: Record<string, unknown> = {},
): Promise<z.infer<T>> {
  // GASは一度googleusercontent.comへ転送して結果を返す。fetchは転送先をたどる（POSTはGETに変わるが、GASはそれで返す）
  const res = await fetch(cfg.url, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ secret: cfg.secret, action, ...payload }),
    redirect: "follow",
  });
  const text = await res.text();
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(
      `GASの応答がJSONではありません（${res.status}）：${text.slice(0, 200)}`,
    );
  }
  const envelope = gasResponseSchema.safeParse(json);
  if (!envelope.success) throw new Error("GASの応答の形が想定と違います");
  if (!envelope.data.ok) {
    throw new Error(`GASのエラー：${envelope.data.error ?? "不明"}`);
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success)
    throw new Error(`GASの「${action}」の応答の形が想定と違います`);
  return parsed.data;
}

export async function listMembers(cfg: GasConfig): Promise<Member[]> {
  return (await call(cfg, "members", membersSchema)).members;
}

export async function listMeetings(cfg: GasConfig): Promise<History> {
  return call(cfg, "history", historySchema);
}

export type RegisterInput = {
  meeting: {
    title: string;
    held_at: string;
    meeting_type: MeetingType;
    participants: string[];
    decisions_summary: string;
    minutes_markdown: string;
    source_file: string;
  };
  todos: Todo[];
  options: RegisterOptions;
};

export async function registerMeeting(
  cfg: GasConfig,
  input: RegisterInput,
): Promise<RegisterResult> {
  return call(cfg, "register", registerResultSchema, input);
}
