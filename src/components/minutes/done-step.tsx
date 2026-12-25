import { ArrowUpRightIcon } from "lucide-react";
import { PageHeading } from "@/components/layout/page-heading";
import { DescriptionList } from "@/components/minutes/description-list";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { RowCard } from "@/components/ui/row-card";
import { ExternalLink } from "@/components/ui/text-link";
import { cn } from "@/lib/utils";
import type { RegisterOptions, RegisterResult } from "@/schemas/minutes";

type Props = {
  title: string;
  result: RegisterResult;
  options: RegisterOptions;
  onNext: () => void;
};

export function DoneStep({ title, result, options, onNext }: Props) {
  const links = [
    {
      href: result.docUrl,
      label: "議事録（Googleドキュメント）",
      note: "決まったフォルダに保存しました",
    },
    {
      href: result.spreadsheetUrl,
      label: "会議一覧とタスク表（スプレッドシート）",
      note: `ToDoを${result.tasks}件追加しました`,
    },
  ];
  const actions = [
    {
      term: "カレンダー",
      detail: options.calendar
        ? `${result.calendared}件の期限を登録しました`
        : "登録しない設定です",
    },
    {
      term: "メール",
      detail: options.email
        ? `${result.notified}件を担当者に通知しました`
        : "通知しない設定です",
    },
  ];

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col items-start gap-2">
          <Badge variant="success">登録済み</Badge>
          <PageHeading title={title} />
        </div>
        <div className="flex flex-col gap-4">
          <RowCard>
            {links.map(({ href, label, note }) => (
              <li
                key={label}
                className="flex items-center justify-between gap-4 py-4"
              >
                <div>
                  <p className="text-base font-semibold">{label}</p>
                  <p className="text-sm text-muted-foreground tabular-nums">
                    {note}
                  </p>
                </div>
                <ExternalLink
                  href={href}
                  srLabel={label}
                  className={cn(
                    buttonVariants({ variant: "outline" }),
                    "no-underline",
                  )}
                >
                  開く
                  <ArrowUpRightIcon aria-hidden="true" data-icon="inline-end" />
                </ExternalLink>
              </li>
            ))}
          </RowCard>
          <DescriptionList items={actions} className="tabular-nums" />
          <p className="text-sm text-muted-foreground">
            担当者か期限が未定のToDoは、タスク表で決めた時点でカレンダー登録・通知します
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-3">
        <Button size="lg" onClick={onNext}>
          次の会議の議事録を作る
        </Button>
        <ButtonLink href="/history" variant="outline" size="lg">
          これまでの議事録を見る
        </ButtonLink>
      </div>
    </div>
  );
}
