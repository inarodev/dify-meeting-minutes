// 評価の対応づけ。正解のToDo・決定事項と、Difyが出したものの「どれとどれが同じ内容か」をGeminiに判断させる。
// 言い回しが違っても同じ作業なら同じとみなすため、文字列の一致では比べない
import type { MinutesResult } from "../../src/lib/minutes-result.ts";
import { generateJson } from "../lib/gemini.ts";
import type { Scenario } from "../testdata/scenario.ts";
import type { Matching } from "./score.ts";

// 判定に使うモデル。無料枠の回数が多いもの（1日500回）にする
export const JUDGE_MODEL = process.env.EVAL_JUDGE_MODEL || "gemini-3.5-flash-lite";

const SYSTEM = `あなたは、議事録を作るAIの出力を採点する担当者です。正解データとAIの出力を見比べて、同じ内容を指しているものを対応づけてください。

- todo_pairs：正解のToDo（E番号）と、出力のToDo（A番号）のうち、同じ作業を指しているものの組
  - 言い回しが違っても、同じ作業なら対応づける。担当者や期限が違っていても、作業が同じなら対応づける（担当者と期限は別に採点する）
  - 1つの正解に対応づける出力は1つまで。1つの出力を2つの正解に使わない
- decision_pairs：正解の決定事項（D番号）と、出力の決定事項（B番号）のうち、同じことを指しているものの組
- leaked：決定事項に入れてはいけないもの（N番号）のうち、出力の決定事項に入ってしまっているものの番号
- 対応するものがなければ空の配列にする`;

const pairsSchema = {
  type: "array",
  items: {
    type: "object",
    properties: { expected: { type: "integer" }, actual: { type: "integer" } },
    required: ["expected", "actual"],
    additionalProperties: false,
  },
};

const SCHEMA = {
  type: "object",
  properties: {
    todo_pairs: pairsSchema,
    decision_pairs: pairsSchema,
    leaked: { type: "array", items: { type: "integer" } },
  },
  required: ["todo_pairs", "decision_pairs", "leaked"],
  additionalProperties: false,
};

const numbered = (prefix: string, items: string[]) =>
  items.length ? items.map((t, i) => `${prefix}${i + 1}. ${t}`).join("\n") : "（なし）";

export async function judge(scenario: Scenario, result: MinutesResult): Promise<Matching> {
  const exp = scenario.expected;
  const user = [
    "## 正解のToDo",
    numbered("E", exp.todos.map((t) => t.task)),
    "",
    "## 出力のToDo",
    numbered("A", result.todos.map((t) => t.task)),
    "",
    "## 正解の決定事項",
    numbered("D", exp.decisions),
    "",
    "## 出力の決定事項",
    numbered("B", result.decisions),
    "",
    "## 決定事項に入れてはいけないもの",
    numbered("N", exp.not_decisions),
    "",
    "番号は数字だけで返してください（E2とA1の組なら、expected: 2、actual: 1）。",
  ].join("\n");
  return generateJson<Matching>({ model: JUDGE_MODEL, system: SYSTEM, user, schema: SCHEMA, thinkingLevel: "low" });
}
