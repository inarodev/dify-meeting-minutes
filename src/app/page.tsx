import { connection } from "next/server";
import { gasConfigured, loadMembers } from "@/lib/member-source";
import { MinutesApp } from "./minutes-app";

/** 日本時間の今日（YYYY-MM-DD） */
function todayJst(): string {
  return new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
}

export default async function Home() {
  // メンバー表・GASの設定・今日の日付を、ビルドのときではなく開くたびに読む
  await connection();
  const source = await loadMembers();
  const memberNote =
    source.warning ??
    (source.from === "file" ? "メンバー表は初期値（data/members.json）を使っています。GASを設定すると、スプレッドシートのメンバー表を使います" : undefined);
  return <MinutesApp members={source.members} memberNote={memberNote} gasReady={gasConfigured()} today={todayJst()} />;
}
