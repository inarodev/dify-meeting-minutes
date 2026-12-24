import { HistoryTable } from "@/components/history/history-table";
import { Notice } from "@/components/ui/notice";
import { ExternalLink } from "@/components/ui/text-link";
import type { HistoryResult } from "@/queries/history";

function HistoryContent({ history }: { history: HistoryResult }) {
  if (history.status === "error") return <Notice>{history.message}</Notice>;
  if (!history.history.meetings.length) {
    return <Notice>まだ登録された議事録はありません</Notice>;
  }
  return <HistoryTable meetings={history.history.meetings} />;
}

export function HistoryView({ history }: { history: HistoryResult }) {
  const spreadsheetUrl =
    history.status === "ok" ? history.history.spreadsheetUrl : "";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold">これまでの議事録</h1>
        <p className="text-muted-foreground">
          スプレッドシートの会議一覧から読み込んでいます
          {spreadsheetUrl && (
            <>
              （
              <ExternalLink href={spreadsheetUrl}>
                スプレッドシートを開く
              </ExternalLink>
              ）
            </>
          )}
        </p>
      </div>
      <HistoryContent history={history} />
    </div>
  );
}
