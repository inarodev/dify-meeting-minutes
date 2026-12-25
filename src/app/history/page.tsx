import type { Metadata } from "next";
import { connection } from "next/server";
import { Container } from "@/components/layout/container";
import { HistoryView } from "@/components/history/history-view";
import { getHistory } from "@/queries/history";

export const metadata: Metadata = {
  title: "これまでの議事録",
  description:
    "これまでに登録した議事録の一覧（スプレッドシートの会議一覧から読み込む）",
};

export default async function HistoryPage() {
  // ビルドのときではなく、開いたときにGASから読む
  await connection();
  const history = await getHistory();
  return (
    <Container>
      <HistoryView history={history} />
    </Container>
  );
}
