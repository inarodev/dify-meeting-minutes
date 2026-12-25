// 評価：テスト用の会議をDifyのワークフローに流し、正解データと照らし合わせる。
// 実行：npm run eval                          （全シナリオの音声（mp3））
//       npm run eval -- --format transcript.txt 01-fillers
//       npm run eval -- --format all 07-numbers （その会議を全形式で）
// 先にnpm run testdata:renderで音声と文字起こしのファイルを作っておく。
// 結果はreports/eval/<日時>/に、まとめ（summary.md）と会議ごとの比較（<ID>__<形式>.md）を書き出す
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { difyConfigFromEnv } from "@/config/env";
import { errorMessage } from "@/lib/utils";
import { membersForDify } from "@/lib/members";
import { runMinutes } from "@/scripts/lib/run-minutes";
import {
  loadPeople,
  loadScenario,
  OUT_DIR,
  ROOT,
  scenarioIds,
} from "@/scripts/testdata/scenario";
import { judge } from "@/scripts/eval/judge";
import { detail, mark, summaryMarkdown } from "@/scripts/eval/report";
import type { Row } from "@/types/eval";
import { score } from "@/scripts/eval/score";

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

function parseArgs(argv: string[]) {
  const formats: string[] = [];
  const ids: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--format") formats.push(argv[++i] ?? "");
    else ids.push(argv[i]);
  }
  const fmt = formats.includes("all")
    ? FORMATS
    : formats.length
      ? formats
      : ["audio.mp3"];
  for (const f of fmt)
    if (!FORMATS.includes(f))
      throw new Error(`知らない形式です：${f}（${FORMATS.join("、")}）`);
  // 動作確認用の短い会議（00-probe）は、指定したときだけ使う
  return {
    formats: fmt,
    ids: ids.length ? ids : scenarioIds().filter((id) => id !== "00-probe"),
  };
}

const { formats, ids } = parseArgs(process.argv.slice(2));
const cfg = difyConfigFromEnv();
const people = loadPeople();
const members = membersForDify(people.members);
const guests = new Map(people.guests.map((g) => [g.name, g.call]));
// 用語・参加者のメモ：画面で人が書くのと同じ程度の内容（自社名と、その会議に出ている社外の人）
const glossaryFor = (speakers: string[]) => {
  const own = `自社：${people.company.replace(/（.*?）/g, "")}`;
  const outside = people.guests
    .filter((g) => speakers.includes(g.call))
    .map((g) => `${(g.company ?? "").replace(/（.*?）/g, "")}の${g.name}さん`);
  return [own, ...outside].join("\n");
};
const stamp = new Date()
  .toLocaleString("sv-SE", { timeZone: "Asia/Tokyo" })
  .replace(/[-:]/g, "")
  .replace(" ", "-");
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
      if (!existsSync(path))
        throw new Error(
          `ファイルがありません。先にnpm run testdata:render -- ${id}を実行してください`,
        );
      row.run = await runMinutes(
        cfg,
        path,
        {
          members,
          meetingDate: scenario.held_at.slice(0, 10),
          glossary: glossaryFor(scenario.speakers),
        },
        USER,
      );
      if (row.run.result.status !== "ok")
        throw new Error("文字を読み取れなかった（status: empty）");
      const result = row.run.result;
      row.score = score(
        scenario,
        result,
        await judge(scenario, result),
        guests,
      );
      writeFileSync(
        join(dir, `${id}__${format}.md`),
        detail(row, { run: row.run, score: row.score, result }),
      );
      const s = row.score;
      console.log(
        `種類${mark(s.typeOk)} ToDo ${s.todos.matched}/${s.todos.expected}（出力${s.todos.actual}）担当者${s.todos.assigneeOk} 期限${s.todos.dueOk} 決定事項${s.decisions.matched}/${s.decisions.expected} 混入${s.decisions.leaked}（${row.run.seconds.toFixed(0)}秒）`,
      );
    } catch (error) {
      row.error = errorMessage(error);
      console.log(`失敗：${row.error.split("\n")[0]}`);
    }
  }
}

writeFileSync(join(dir, "summary.md"), summaryMarkdown(rows, stamp));
writeFileSync(
  join(dir, "results.json"),
  JSON.stringify(
    rows.map((r) => ({
      id: r.id,
      format: r.format,
      run: r.run,
      score: r.score,
      error: r.error,
    })),
    null,
    2,
  ),
);
console.log(
  `\n${summaryMarkdown(rows, stamp).split("\n").slice(2, 15).join("\n")}`,
);
console.log(`\n詳しい結果：reports/eval/${stamp}/`);
