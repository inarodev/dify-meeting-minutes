// メンバー表を読む（サーバー側だけで使う）。
// GASの設定があればスプレッドシートのメンバー表から、なければリポジトリのsrc/data/members.json（初期値）から読む
import data from "@/data/members.json";
import { gasConfigFromEnv, listMembers } from "@/lib/gas";
import type { Member } from "@/lib/members";

export type MemberSource = {
  members: Member[];
  from: "sheet" | "file";
  warning?: string;
};

export function gasConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.GAS_WEBAPP_URL && env.GAS_SHARED_SECRET);
}

const fileMembers = (): Member[] =>
  data.members.map((m) => ({ name: m.name, call: m.call }));

// GASの呼び出しは1回に3秒ほどかかるので、メンバー表は5分のあいだサーバーのメモリに持っておく
// （メンバー表はめったに変わらない。スプレッドシートで直したら、5分以内に反映される）
const CACHE_MS = 5 * 60 * 1000;
let cache: { at: number; value: MemberSource } | undefined;

export async function loadMembers(): Promise<MemberSource> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.value;
  const value = await fetchMembers();
  // 読めなかったときは次の表示で読み直したいので、スプレッドシートから読めたときだけ持っておく
  if (value.from === "sheet") cache = { at: Date.now(), value };
  return value;
}

async function fetchMembers(): Promise<MemberSource> {
  if (!gasConfigured()) return { members: fileMembers(), from: "file" };
  try {
    const members = await listMembers(gasConfigFromEnv());
    if (members.length) return { members, from: "sheet" };
    return {
      members: fileMembers(),
      from: "file",
      warning: "スプレッドシートのメンバー表が空なので、初期値を使います",
    };
  } catch (error) {
    return {
      members: fileMembers(),
      from: "file",
      warning: `スプレッドシートのメンバー表を読めなかったので、初期値を使います（${(error as Error).message}）`,
    };
  }
}
