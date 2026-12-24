import type { Metadata } from "next";
import { connection } from "next/server";
import { type History, loadHistory } from "@/lib/history-source";
import { gasConfigured } from "@/lib/member-source";

export const metadata: Metadata = { title: "これまでの議事録｜議事録デスク" };

async function load(): Promise<History | { error: string }> {
  if (!gasConfigured())
    return {
      error:
        "GASの設定が済んでいないため、まだ表示できません（docs/gas-setup.md）",
    };
  try {
    return await loadHistory();
  } catch (error) {
    return {
      error: `スプレッドシートの会議一覧を読めませんでした：${(error as Error).message}`,
    };
  }
}

export default async function HistoryPage() {
  // スプレッドシートの会議一覧を、ビルドのときではなく開くたびに読む
  await connection();
  const data = await load();
  return (
    <section aria-labelledby="history-title">
      <h1 id="history-title" className="text-2xl font-bold">
        これまでの議事録
      </h1>
      <p className="mt-2 text-ink-soft">
        スプレッドシートの会議一覧から読み込んでいます
        {"spreadsheetUrl" in data && data.spreadsheetUrl && (
          <>
            （
            <a
              href={data.spreadsheetUrl}
              target="_blank"
              rel="noreferrer"
              className="text-pine underline underline-offset-4"
            >
              スプレッドシートを開く
              <span className="sr-only">（新しいタブ）</span>
            </a>
            ）
          </>
        )}
      </p>
      {"error" in data ? (
        <p className="mt-6 rounded-md border border-line bg-surface px-4 py-3 text-sm">
          {data.error}
        </p>
      ) : data.meetings.length === 0 ? (
        <p className="mt-6 rounded-md border border-line bg-surface px-4 py-3 text-sm">
          まだ登録された議事録はありません
        </p>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-lg border border-line bg-surface">
          <table className="w-full border-collapse text-sm">
            <thead className="bg-paper text-left">
              <tr>
                <th scope="col" className="px-4 py-3 font-bold">
                  日時
                </th>
                <th scope="col" className="px-4 py-3 font-bold">
                  会議名
                </th>
                <th scope="col" className="px-4 py-3 font-bold">
                  種類
                </th>
                <th scope="col" className="px-4 py-3 font-bold">
                  決定事項
                </th>
                <th scope="col" className="px-4 py-3 font-bold">
                  議事録
                </th>
              </tr>
            </thead>
            <tbody>
              {data.meetings.map((m) => (
                <tr key={m.id} className="border-t border-line align-top">
                  <td className="tabular px-4 py-3 whitespace-nowrap">
                    {m.heldAt}
                  </td>
                  <td className="px-4 py-3 font-bold">{m.title}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {m.meetingType}
                  </td>
                  <td className="px-4 py-3 text-ink-soft">
                    {m.decisionsSummary}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {m.docUrl ? (
                      <a
                        href={m.docUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-pine underline underline-offset-4"
                      >
                        開く
                        <span className="sr-only">
                          （{m.title}の議事録、新しいタブ）
                        </span>
                      </a>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
