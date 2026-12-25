import { HistoryTable } from "@/components/history/history-table";
import { PageHeading } from "@/components/layout/page-heading";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ExternalLink } from "@/components/ui/text-link";
import type { HistoryResult } from "@/types/history";

function Message({ children }: { children: string }) {
  return (
    <Alert role="status">
      <AlertDescription>{children}</AlertDescription>
    </Alert>
  );
}

function HistoryContent({ history }: { history: HistoryResult }) {
  if (history.status === "error") return <Message>{history.message}</Message>;
  if (!history.history.meetings.length) {
    return <Message>まだ登録された議事録はありません</Message>;
  }
  return <HistoryTable meetings={history.history.meetings} />;
}

export function HistoryView({ history }: { history: HistoryResult }) {
  const spreadsheetUrl =
    history.status === "ok" ? history.history.spreadsheetUrl : "";

  return (
    <div className="flex flex-col gap-6">
      <PageHeading title="これまでの議事録">
        <p>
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
      </PageHeading>
      <HistoryContent history={history} />
    </div>
  );
}
