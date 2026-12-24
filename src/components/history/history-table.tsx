import { Card } from "@/components/ui/card";
import { ExternalLink } from "@/components/ui/text-link";
import type { MeetingRow } from "@/schemas/history";

const COLUMNS = ["日時", "会議名", "種類", "決定事項", "議事録"];

export function HistoryTable({ meetings }: { meetings: MeetingRow[] }) {
  return (
    <Card className="overflow-x-auto p-0">
      <table className="w-full border-collapse text-sm">
        <thead className="bg-background text-left">
          <tr>
            {COLUMNS.map((column) => (
              <th key={column} scope="col" className="px-4 py-3 font-bold">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {meetings.map((m) => (
            <tr key={m.id} className="border-t border-border align-top">
              <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                {m.heldAt}
              </td>
              <td className="px-4 py-3 font-bold">{m.title}</td>
              <td className="px-4 py-3 whitespace-nowrap">{m.meetingType}</td>
              <td className="px-4 py-3 text-muted-foreground">
                {m.decisionsSummary}
              </td>
              <td className="px-4 py-3 whitespace-nowrap">
                {m.docUrl ? (
                  <ExternalLink href={m.docUrl} srLabel={`${m.title}の議事録`}>
                    開く
                  </ExternalLink>
                ) : (
                  <>
                    <span aria-hidden="true">—</span>
                    <span className="sr-only">なし</span>
                  </>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
