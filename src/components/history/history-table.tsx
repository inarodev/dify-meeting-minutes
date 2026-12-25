import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ExternalLink } from "@/components/ui/text-link";
import type { MeetingRow } from "@/schemas/history";

const COLUMNS = ["日時", "会議名", "種類", "決定事項", "議事録"];

export function HistoryTable({ meetings }: { meetings: MeetingRow[] }) {
  return (
    <Card className="py-0">
      <Table>
        <TableHeader>
          <TableRow>
            {COLUMNS.map((column) => (
              <TableHead key={column} scope="col" className="px-5">
                {column}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {meetings.map((m) => (
            <TableRow key={m.id}>
              <TableCell className="px-5 py-3 align-top tabular-nums">
                {m.heldAt}
              </TableCell>
              <TableCell className="min-w-40 px-5 py-3 align-top font-semibold whitespace-normal">
                {m.title}
              </TableCell>
              <TableCell className="px-5 py-3 align-top">
                {m.meetingType}
              </TableCell>
              <TableCell className="min-w-60 px-5 py-3 align-top whitespace-normal text-muted-foreground">
                {m.decisionsSummary}
              </TableCell>
              <TableCell className="px-5 py-3 align-top">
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
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}
