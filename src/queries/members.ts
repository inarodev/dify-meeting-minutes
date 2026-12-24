import "server-only";
import { cacheLife } from "next/cache";
import { gasConfigFromEnv, gasConfigured } from "@/config/env";
import data from "@/data/members.json";
import { listMembers } from "@/lib/gas";
import { errorMessage } from "@/lib/utils";
import type { Member } from "@/schemas/members";

export type MemberSource = {
  members: Member[];
  from: "sheet" | "file";
  // 初期値を使ったときに、画面に出す説明
  note?: string;
};

const FILE_MEMBERS: Member[] = data.members.map((m) => ({
  name: m.name,
  call: m.call,
}));

async function fetchSheetMembers(): Promise<Member[]> {
  "use cache";
  // GASの呼び出しは1回に3秒ほどかかる。メンバー表はめったに変わらないので、直したら5分以内に反映されればよい
  cacheLife({ revalidate: 300 });
  return listMembers(gasConfigFromEnv());
}

/** GASの設定があればスプレッドシートのメンバー表を、なければsrc/data/members.json（初期値）を使う */
export async function getMembers(): Promise<MemberSource> {
  if (!gasConfigured()) {
    return {
      members: FILE_MEMBERS,
      from: "file",
      note: "メンバー表は初期値（src/data/members.json）を使っています。GASを設定すると、スプレッドシートのメンバー表を使います",
    };
  }
  try {
    const members = await fetchSheetMembers();
    if (members.length) return { members, from: "sheet" };
    return {
      members: FILE_MEMBERS,
      from: "file",
      note: "スプレッドシートのメンバー表が空なので、初期値を使います",
    };
  } catch (error) {
    return {
      members: FILE_MEMBERS,
      from: "file",
      note: `スプレッドシートのメンバー表を読めなかったので、初期値を使います（${errorMessage(error)}）`,
    };
  }
}
