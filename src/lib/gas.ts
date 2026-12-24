// GASのウェブアプリを呼ぶ（サーバー側だけで使う。URLとシークレットをブラウザに出さないため）。
// GASのウェブアプリはヘッダーを読めないので、共有シークレットは本文のsecretに入れる（gas/webapp.js）
import type { Member } from "@/lib/members";
import type { MeetingType } from "@/lib/meeting-types";
import type { Todo } from "@/lib/minutes-result";

export type GasConfig = { url: string; secret: string };

export function gasConfigFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): GasConfig {
  const url = env.GAS_WEBAPP_URL;
  const secret = env.GAS_SHARED_SECRET;
  if (!url || !secret)
    throw new Error(
      "GAS_WEBAPP_URLとGAS_SHARED_SECRETを設定してください（.env.local）",
    );
  return { url, secret };
}

async function call<T>(
  cfg: GasConfig,
  action: string,
  payload: Record<string, unknown> = {},
): Promise<T> {
  // GASは一度googleusercontent.comへ転送して結果を返す。fetchは転送先をたどる（POSTはGETに変わるが、GASはそれで返す）
  const res = await fetch(cfg.url, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ secret: cfg.secret, action, ...payload }),
    redirect: "follow",
  });
  const text = await res.text();
  let json: { ok?: boolean; error?: string } & Record<string, unknown>;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(
      `GASの応答がJSONではありません（${res.status}）：${text.slice(0, 200)}`,
    );
  }
  if (!json.ok) throw new Error(`GASのエラー：${json.error ?? "不明"}`);
  return json as T;
}

export async function listMembers(cfg: GasConfig): Promise<Member[]> {
  return (await call<{ members: Member[] }>(cfg, "members")).members;
}

export type MeetingRow = {
  id: string;
  heldAt: string;
  title: string;
  meetingType: string;
  participants: string;
  decisionsSummary: string;
  docUrl: string;
  registeredAt: string;
};

/** 会議一覧（新しい順）と、スプレッドシートのURL */
export async function listMeetings(
  cfg: GasConfig,
): Promise<{ meetings: MeetingRow[]; spreadsheetUrl: string }> {
  const res = await call<{ meetings: MeetingRow[]; spreadsheetUrl?: string }>(
    cfg,
    "history",
  );
  return { meetings: res.meetings, spreadsheetUrl: res.spreadsheetUrl ?? "" };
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
  options: { calendar: boolean; email: boolean };
};

export type RegisterResult = {
  meetingId: string;
  docUrl: string;
  spreadsheetUrl: string;
  tasks: number;
  calendared: number;
  notified: number;
};

export async function registerMeeting(
  cfg: GasConfig,
  input: RegisterInput,
): Promise<RegisterResult> {
  return call<RegisterResult>(cfg, "register", input);
}
