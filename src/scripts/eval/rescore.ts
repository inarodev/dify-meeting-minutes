// 評価の採点し直し：Difyに流し直さず、保存してある結果（results.json）を、今の正解データと採点のやり方で採点し直す。
// 実行：npm run eval:rescore -- reports/eval/20261216-132928
// 結果は、同じフォルダのrescored-<日時>/に書き出す
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { runInfoSchema } from "@/scripts/lib/run-minutes";
import { loadPeople, loadScenario, ROOT } from "@/scripts/testdata/scenario";
import { judge } from "@/scripts/eval/judge";
import { detail, mark, summaryMarkdown } from "@/scripts/eval/report";
import type { Row } from "@/types/eval";
import { score } from "@/scripts/eval/score";

const src = process.argv[2];
if (!src)
  throw new Error(
    "採点し直すフォルダを指定してください（例：npm run eval:rescore -- reports/eval/20261216-132928）",
  );
const saved = z
  .array(
    z.object({
      id: z.string(),
      format: z.string(),
      run: runInfoSchema.optional(),
    }),
  )
  .parse(JSON.parse(readFileSync(join(ROOT, src, "results.json"), "utf8")));
const people = loadPeople();
const guests = new Map(people.guests.map((g) => [g.name, g.call]));
const stamp = new Date()
  .toLocaleString("sv-SE", { timeZone: "Asia/Tokyo" })
  .replace(/[-:]/g, "")
  .replace(" ", "-");
const dir = join(ROOT, src, `rescored-${stamp}`);
mkdirSync(dir, { recursive: true });

const rows: Row[] = [];
for (const item of saved) {
  const row: Row = {
    id: item.id,
    format: item.format,
    scenario: loadScenario(item.id),
    run: item.run,
  };
  rows.push(row);
  const { run } = item;
  if (!run || run.result.status !== "ok") {
    row.error = "保存した結果に議事録がない";
    continue;
  }
  const result = run.result;
  row.score = score(
    row.scenario,
    result,
    await judge(row.scenario, result),
    guests,
  );
  writeFileSync(
    join(dir, `${row.id}__${row.format}.md`),
    detail(row, { run, score: row.score, result }),
  );
  const s = row.score;
  console.log(
    `${row.id} ${row.format}：種類${mark(s.typeOk)} ToDo ${s.todos.matched}/${s.todos.expected}（出力${s.todos.actual}）担当者${s.todos.assigneeOk} 期限${s.todos.dueOk} 決定事項${s.decisions.matched}/${s.decisions.expected} 混入${s.decisions.leaked}`,
  );
}
writeFileSync(join(dir, "summary.md"), summaryMarkdown(rows, stamp));
console.log(
  `\n${summaryMarkdown(rows, stamp).split("\n").slice(2, 15).join("\n")}`,
);
console.log(`\n詳しい結果：${src}/rescored-${stamp}/`);
