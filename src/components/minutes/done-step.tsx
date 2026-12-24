import { Button } from "@/components/ui/button";
import { DescriptionList } from "@/components/ui/description-list";
import { Stamp } from "@/components/ui/stamp";
import { ExternalLink, TextLink } from "@/components/ui/text-link";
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
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      <div className="flex flex-col items-start gap-3">
        <Stamp variant="primary">登録済み</Stamp>
        <h1 className="text-2xl font-bold">{title}</h1>
      </div>
      <ul className="flex flex-col gap-3">
        {links.map(({ href, label, note }) => (
          <li key={label}>
            <ExternalLink
              href={href}
              className="flex items-center justify-between rounded-lg border border-border bg-card px-5 py-4 text-foreground no-underline hover:border-primary"
            >
              <span className="flex flex-col">
                <span className="font-bold">{label}</span>
                <span className="text-sm text-muted-foreground tabular-nums">
                  {note}
                </span>
              </span>
              <span aria-hidden="true">↗</span>
            </ExternalLink>
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-2">
        <DescriptionList items={actions} className="tabular-nums" />
        <p className="text-sm text-muted-foreground">
          担当者か期限が未定のToDoは、タスク表で決めた時点でカレンダー登録・通知します
        </p>
      </div>
      <div className="flex flex-wrap gap-3 pt-2">
        <Button onClick={onNext}>次の会議の議事録を作る</Button>
        <TextLink href="/history" className="px-5 py-3">
          これまでの議事録を見る
        </TextLink>
      </div>
    </div>
  );
}
