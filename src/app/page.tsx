import { connection } from "next/server";
import { warmHistory } from "@/lib/history-source";
import { gasConfigured, loadMembers } from "@/lib/member-source";
import { MinutesApp } from "@/app/minutes-app";

/** 日本時間の今日（YYYY-MM-DD） */
function todayJst(): string {
  return new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
}

export default async function Home() {
  // メンバー表・GASの設定・今日の日付を、ビルドのときではなく開くたびに読む
  await connection();
  // 「これまでの議事録」をすぐ開けるよう、会議一覧を裏で読み始めておく
  if (gasConfigured()) warmHistory();
  const source = await loadMembers();
  const memberNote =
    source.warning ??
    (source.from === "file"
      ? "メンバー表は初期値（src/data/members.json）を使っています。GASを設定すると、スプレッドシートのメンバー表を使います"
      : undefined);
  return (
    <MinutesApp
      members={source.members}
      memberNote={memberNote}
      gasReady={gasConfigured()}
      today={todayJst()}
    />
  );
}
