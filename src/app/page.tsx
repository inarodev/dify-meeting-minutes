import type { Metadata } from "next";
import { connection } from "next/server";
import { MinutesApp } from "@/components/minutes/minutes-app";
import { gasConfigured } from "@/config/env";
import { SITE_DESCRIPTION, SITE_NAME } from "@/config/site";
import { todayJst } from "@/lib/dates";
import { prefetchHistory } from "@/queries/history";
import { getMembers } from "@/queries/members";

export const metadata: Metadata = {
  title: `議事録・タスク自動化 | ${SITE_NAME}`,
  description: SITE_DESCRIPTION,
};

export default async function Home() {
  // メンバー表・GASの設定・今日の日付を、ビルドのときではなく開くたびに読む
  await connection();
  prefetchHistory();
  const source = await getMembers();
  return (
    <MinutesApp
      members={source.members}
      memberNote={source.note}
      gasReady={gasConfigured()}
      today={todayJst()}
    />
  );
}
