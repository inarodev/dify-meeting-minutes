// 評価：テスト用の会議をDifyのワークフローに流し、正解データと照らし合わせる。
// 実行：npm run eval                          （全シナリオの音声（mp3））
//       npm run eval -- --format transcript.txt 01-fillers
//       npm run eval -- --format all 07-numbers （その会議を全形式で）
// 先にnpm run testdata:renderで音声と文字起こしのファイルを作っておく。
// 結果はreports/eval/<日時>/に、まとめ（summary.md）と会議ごとの比較（<ID>__<形式>.md）を書き出す
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { difyConfigFromEnv } from "../../src/lib/dify";
import { membersForDify } from "../../src/lib/members";
import type { MinutesResult } from "../../src/lib/minutes-result";
import { runMinutes, type RunInfo } from "../lib/run-minutes";
import { loadPeople, loadScenario, OUT_DIR, ROOT, type Scenario, scenarioIds } from "../testdata/scenario";
import { JUDGE_MODEL, judge } from "./judge";
import { percent, type Score, score, summarize } from "./score";

const FORMATS = [
  "audio.mp3",
  "audio.m4a",
  "audio.wav",
  "transcript.txt",
  "transcript.md",
  "zoom.vtt",
  "teams.vtt",
  "transcript.docx",
  "transcript.pdf",
];
const USER = "eval-script";

type Row = { id: string; format: string; scenario: Scenario; run?: RunInfo; score?: Score; error?: string };

function parseArgs(argv: string[]) {
  const formats: string[] = [];
  const ids: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--format") formats.push(argv[++i] ?? "");
    else ids.push(argv[i]!);
  }
  const fmt = formats.includes("all") ? FORMATS : formats.length ? formats : ["audio.mp3"];
  for (const f of fmt) if (!FORMATS.includes(f)) throw new Error(`知らない形式です：${f}（${FORMATS.join("、")}）`);
  // 動作確認用の短い会議（00-probe）は、指定したときだけ使う
  return { formats: fmt, ids: ids.length ? ids : scenarioIds().filter((id) => id !== "00-probe") };
}

const mark = (ok: boolean) => (ok ? "○" : "×");

/** 会議ごとの比較（正解と出力のToDo・決定事項、議事録の全文） */
function detail(row: Row, result: MinutesResult): string {
  const s = row.score!;
  const exp = row.scenario.expected;
  const todoRows = s.todoChecks.map((c) => {
    const a = c.actual;
    return `| ${c.expected.task} | ${a ? a.task : "（なし）"} | ${c.expected.assignee} | ${a ? `${a.assignee} ${mark(c.assigneeOk)}` : "-"} | ${c.expected.due} | ${a ? `${a.due} ${mark(c.dueOk)}` : "-"} |`;
  });
  const extra = s.extraTodos.map((n) => {
    const a = result.todos[n - 1]!;
    return `| （正解にない） | ${a.task} | - | ${a.assignee} | - | ${a.due} |`;
  });
  return [
    `# ${row.id}（${row.scenario.pattern}）・${row.format}`,
    "",
    `- 会議の種類：正解「${row.scenario.meeting_type}」、出力「${result.meeting_type}」${mark(s.typeOk)}（理由：${result.meeting_type_reason ?? ""}）`,
    `- 所要時間：${row.run!.seconds.toFixed(1)}秒、${row.run!.totalTokens}トークン${row.run!.retries.length ? `、再試行${row.run!.retries.length}回` : ""}`,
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
    ...(exp.decisions.length ? exp.decisions.map((d) => `- ${d}`) : ["- （なし）"]),
    "",
    "出力：",
    ...(result.decisions.length ? result.decisions.map((d) => `- ${d}`) : ["- （なし）"]),
    "",
    "決定事項に入れてはいけないもの：",
    ...(exp.not_decisions.length ? exp.not_decisions.map((d) => `- ${d}`) : ["- （なし）"]),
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

function summaryMarkdown(rows: Row[], stamp: string): string {
  const scored = rows.filter((r) => r.score);
  const sum = summarize(scored.map((r) => r.score!));
  const table = rows.map((r) => {
    if (!r.score) return `| ${r.id} | ${r.format} | 失敗：${(r.error ?? "").split("\n")[0]} | | | | | | |`;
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
      `${r.run!.seconds.toFixed(0)}秒`,
    ].join(" | ");
  });
  return [
    `# 評価の結果（${stamp}）`,
    "",
    `採点の対応づけ：${JUDGE_MODEL}。実行${rows.length}件、うち失敗${rows.length - scored.length}件`,
    "",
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
    "| シナリオ | 形式 | 種類 | ToDo | 担当者 | 期限 | 決定事項 | 撤回案の混入 | 時間 |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    ...table.map((t) => `| ${t} |`),
    "",
  ].join("\n");
}

const { formats, ids } = parseArgs(process.argv.slice(2));
const cfg = difyConfigFromEnv();
const people = loadPeople();
const members = membersForDify(people.members);
const stamp = new Date().toLocaleString("sv-SE", { timeZone: "Asia/Tokyo" }).replace(/[-:]/g, "").replace(" ", "-").slice(0, 13);
const dir = join(ROOT, "reports/eval", stamp);
mkdirSync(dir, { recursive: true });

const rows: Row[] = [];
for (const id of ids) {
  const scenario = loadScenario(id);
  for (const format of formats) {
    const path = join(OUT_DIR, id, format);
    const row: Row = { id, format, scenario };
    rows.push(row);
    process.stdout.write(`${id} ${format}：`);
    try {
      if (!existsSync(path)) throw new Error(`ファイルがありません。先にnpm run testdata:render -- ${id}を実行してください`);
      row.run = await runMinutes(cfg, path, { members, meetingDate: scenario.held_at.slice(0, 10) }, USER);
      if (row.run.result.status !== "ok") throw new Error("文字を読み取れなかった（status: empty）");
      const result = row.run.result;
      row.score = score(scenario, result, await judge(scenario, result));
      writeFileSync(join(dir, `${id}__${format}.md`), detail(row, result));
      const s = row.score;
      console.log(
        `種類${mark(s.typeOk)} ToDo ${s.todos.matched}/${s.todos.expected}（出力${s.todos.actual}）担当者${s.todos.assigneeOk} 期限${s.todos.dueOk} 決定事項${s.decisions.matched}/${s.decisions.expected} 混入${s.decisions.leaked}（${row.run.seconds.toFixed(0)}秒）`,
      );
    } catch (error) {
      row.error = (error as Error).message;
      console.log(`失敗：${row.error.split("\n")[0]}`);
    }
  }
}

writeFileSync(join(dir, "summary.md"), summaryMarkdown(rows, stamp));
writeFileSync(
  join(dir, "results.json"),
  JSON.stringify(rows.map((r) => ({ id: r.id, format: r.format, run: r.run, score: r.score, error: r.error })), null, 2),
);
console.log(`\n${summaryMarkdown(rows, stamp).split("\n").slice(4, 13).join("\n")}`);
console.log(`\n詳しい結果：reports/eval/${stamp}/`);
