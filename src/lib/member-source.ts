// メンバー表を読む（サーバー側だけで使う）。
// GASの設定があればスプレッドシートのメンバー表から、なければリポジトリのdata/members.json（初期値）から読む
import data from "../../data/members.json";
import { gasConfigFromEnv, listMembers } from "./gas";
import type { Member } from "./members";

export type MemberSource = { members: Member[]; from: "sheet" | "file"; warning?: string };

export function gasConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.GAS_WEBAPP_URL && env.GAS_SHARED_SECRET);
}

const fileMembers = (): Member[] => data.members.map((m) => ({ name: m.name, call: m.call }));

export async function loadMembers(): Promise<MemberSource> {
  if (!gasConfigured()) return { members: fileMembers(), from: "file" };
  try {
    const members = await listMembers(gasConfigFromEnv());
    if (members.length) return { members, from: "sheet" };
    return { members: fileMembers(), from: "file", warning: "スプレッドシートのメンバー表が空なので、初期値を使います" };
  } catch (error) {
    return {
      members: fileMembers(),
      from: "file",
      warning: `スプレッドシートのメンバー表を読めなかったので、初期値を使います（${(error as Error).message}）`,
    };
  }
}
