"use client";
import Link from "next/link";
import type { RegisterResult } from "@/lib/gas";

type Props = {
  title: string;
  result: RegisterResult;
  options: { calendar: boolean; email: boolean };
  onNext: () => void;
};

export function DoneStep({ title, result, options, onNext }: Props) {
  return (
    <section aria-labelledby="done-title" className="mx-auto max-w-xl">
      <p className="stamp border-pine text-pine">登録済み</p>
      <h1 id="done-title" className="mt-3 text-2xl font-bold">
        {title}
      </h1>
      <ul className="mt-6 space-y-3">
        <li>
          <a
            href={result.docUrl}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-between rounded-lg border border-line bg-surface px-5 py-4 hover:border-pine"
          >
            <span>
              <span className="block font-bold">
                議事録（Googleドキュメント）
              </span>
              <span className="text-sm text-ink-soft">
                決まったフォルダに保存しました
              </span>
            </span>
            <span aria-hidden>↗</span>
            <span className="sr-only">（新しいタブで開きます）</span>
          </a>
        </li>
        <li>
          <a
            href={result.spreadsheetUrl}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-between rounded-lg border border-line bg-surface px-5 py-4 hover:border-pine"
          >
            <span>
              <span className="block font-bold">
                会議一覧とタスク表（スプレッドシート）
              </span>
              <span className="tabular text-sm text-ink-soft">
                ToDoを{result.tasks}件追加しました
              </span>
            </span>
            <span aria-hidden>↗</span>
            <span className="sr-only">（新しいタブで開きます）</span>
          </a>
        </li>
      </ul>
      <dl className="tabular mt-6 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-ink-soft">カレンダー</dt>
        <dd>
          {options.calendar
            ? `${result.calendared}件の期限を登録しました`
            : "登録しない設定です"}
        </dd>
        <dt className="text-ink-soft">メール</dt>
        <dd>
          {options.email
            ? `${result.notified}件を担当者に通知しました`
            : "通知しない設定です"}
        </dd>
      </dl>
      <p className="mt-2 text-sm text-ink-soft">
        担当者か期限が未定のToDoは、タスク表で決めた時点でカレンダー登録・通知します
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={onNext}
          className="rounded-md bg-pine px-5 py-3 font-bold text-white hover:bg-pine-deep"
        >
          次の会議の議事録を作る
        </button>
        <Link
          href="/history"
          className="rounded-md px-5 py-3 text-pine underline underline-offset-4"
        >
          これまでの議事録を見る
        </Link>
      </div>
    </section>
  );
}
