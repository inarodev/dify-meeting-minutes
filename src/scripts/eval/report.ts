// 評価の結果をMarkdownにする（npm run evalとnpm run eval:rescoreで使う）
import type { MinutesResult } from "@/schemas/minutes";
import type { RunInfo } from "@/scripts/lib/run-minutes";
import type { Scenario } from "@/scripts/testdata/scenario";
import { JUDGE_MODEL } from "@/scripts/eval/judge";
import { percent, type Score, summarize } from "@/scripts/eval/score";

export type Row = {
  id: string;
  format: string;
  scenario: Scenario;
  run?: RunInfo;
  score?: Score;
  error?: string;
};

export const mark = (ok: boolean) => (ok ? "○" : "×");

/** 会議ごとの比較（正解と出力のToDo・決定事項、議事録の全文） */
type Scored = { run: RunInfo; score: Score; result: MinutesResult };

export function detail(row: Row, { run, score: s, result }: Scored): string {
  const exp = row.scenario.expected;
  const todoRows = s.todoChecks.map((c) => {
    const a = c.actual;
    return `| ${c.expected.task} | ${a ? a.task : "（なし）"} | ${c.expected.assignee} | ${a ? `${a.assignee} ${mark(c.assigneeOk)}` : "-"} | ${c.expected.due} | ${a ? `${a.due} ${mark(c.dueOk)}` : "-"} |`;
  });
  const extra = s.extraTodos.map((n) => {
    const a = result.todos[n - 1];
    return `| （正解にない） | ${a.task} | - | ${a.assignee} | - | ${a.due} |`;
  });
  return [
    `# ${row.id}（${row.scenario.pattern}）・${row.format}`,
    "",
    `- 会議の種類：正解「${row.scenario.meeting_type}」、出力「${result.meeting_type}」${mark(s.typeOk)}（理由：${result.meeting_type_reason ?? ""}）`,
    `- 所要時間：${run.seconds.toFixed(1)}秒、${run.totalTokens}トークン${run.retries.length ? `、再試行${run.retries.length}回` : ""}`,
    "",
    "## ToDo",
    "",
    "| 正解 | 出力 | 担当者（正解） | 担当者（出力） | 期限（正解） | 期限（出力） |",
    "| --- | --- | --- | --- | --- | --- |",
    ...todoRows,
    ...extra,
    "",
    "## 決定事項",
    "",
    "正解：",
    ...(exp.decisions.length
      ? exp.decisions.map((d) => `- ${d}`)
      : ["- （なし）"]),
    "",
    "出力：",
    ...(result.decisions.length
      ? result.decisions.map((d) => `- ${d}`)
      : ["- （なし）"]),
    "",
    "決定事項に入れてはいけないもの：",
    ...(exp.not_decisions.length
      ? exp.not_decisions.map((d) => `- ${d}`)
      : ["- （なし）"]),
    `- 入ってしまった数：${s.decisions.leaked}`,
    "",
    "## 出力された議事録",
    "",
    result.minutes_markdown,
    "",
    "## 書き起こし・抽出した本文",
    "",
    "```text",
    result.transcript,
    "```",
    "",
  ].join("\n");
}

export function summaryMarkdown(rows: Row[], stamp: string): string {
  const scores = rows.flatMap((r) => (r.score ? [r.score] : []));
  const sum = summarize(scores);
  const table = rows.map((r) => {
    if (!r.score)
      return `| ${r.id} | ${r.format} | 失敗：${(r.error ?? "").split("\n")[0]} | | | | | | |`;
    const s = r.score;
    return [
      r.id,
      r.format,
      mark(s.typeOk),
      `${s.todos.matched}/${s.todos.expected}（出力${s.todos.actual}）`,
      `${s.todos.assigneeOk}/${s.todos.matched}`,
      `${s.todos.dueOk}/${s.todos.matched}`,
      `${s.decisions.matched}/${s.decisions.expected}（出力${s.decisions.actual}）`,
      String(s.decisions.leaked),
      r.run ? `${r.run.seconds.toFixed(0)}秒` : "-",
    ].join(" | ");
  });
  const header = [
    `# 評価の結果（${stamp}）`,
    "",
    `採点の対応づけ：${JUDGE_MODEL}。実行${rows.length}件、うち失敗${rows.length - scores.length}件`,
    "",
  ];
  const tableHeader = [
    "| シナリオ | 形式 | 種類 | ToDo | 担当者 | 期限 | 決定事項 | 撤回案の混入 | 時間 |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- |",
  ];
  // 採点できた実行がないときは、割合を出さない（0件どうしの割合は満点になってしまうため）
  if (!scores.length)
    return [
      ...header,
      "採点できた実行がありません。",
      "",
      ...tableHeader,
      ...table.map((t) => `| ${t} |`),
      "",
    ].join("\n");
  return [
    ...header,
    "| 項目 | 値 |",
    "| --- | --- |",
    `| 会議の種類の正解率 | ${percent(sum.typeAccuracy)} |`,
    `| ToDoの再現率（正解のうち出力にあった割合） | ${percent(sum.todoRecall)} |`,
    `| ToDoの適合率（出力のうち正解にあった割合） | ${percent(sum.todoPrecision)} |`,
    `| 担当者の正解率（対応づいたToDoのうち） | ${percent(sum.assigneeAccuracy)} |`,
    `| 期限の正解率（対応づいたToDoのうち） | ${percent(sum.dueAccuracy)} |`,
    `| 決定事項の再現率 | ${percent(sum.decisionRecall)} |`,
    `| 決定事項の適合率 | ${percent(sum.decisionPrecision)} |`,
    `| 決定事項に入れてはいけないものが入った数 | ${sum.leaked} |`,
    "",
    ...tableHeader,
    ...table.map((t) => `| ${t} |`),
    "",
  ].join("\n");
}
