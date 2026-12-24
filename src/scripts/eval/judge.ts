// 評価の対応づけ。正解のToDo・決定事項と、Difyが出したものの「どれとどれが同じ内容か」をGeminiに判断させる。
// 言い回しが違っても同じ作業なら同じとみなすため、文字列の一致では比べない
import type { MinutesResult } from "@/schemas/minutes";
import { generateJson } from "@/scripts/lib/gemini";
import type { Scenario } from "@/scripts/testdata/scenario";
import { type Matching, matchingSchema } from "@/scripts/eval/score";

// 判定に使うモデル。無料枠の回数が多いもの（1日500回）にする
export const JUDGE_MODEL =
  process.env.EVAL_JUDGE_MODEL || "gemini-3.5-flash-lite";

const SYSTEM = `あなたは、議事録を作るAIの出力を採点する担当者です。正解データとAIの出力を見比べて、同じ内容を指しているものを対応づけてください。

- todo_pairs：正解のToDo（E番号）と、出力のToDo（A番号）のうち、同じ作業を指しているものの組
  - 中心の作業（何をするか）が同じなら対応づける。言い回し、目的、手段、送り先、付け足しの作業が違っても同じとみなす
    - 例：「URLを発行して小野と青木に送る」と「URLを発行し接続テストの準備をする」は同じ（中心はURLの発行）
    - 例：「遠藤に確認をとる」と「遠藤に確認をとって方針を決めておく」は同じ
  - 担当者や期限が違っていても、作業が同じなら対応づける（担当者と期限は別に採点する）
  - 1つの正解に対応づける出力は1つまで。1つの出力を2つの正解に使わない
- decision_pairs：正解の決定事項（D番号）と、出力の決定事項（B番号）のうち、同じことを指しているものの組
- leaked：決定事項に入れてはいけないもの（N番号）のうち、出力の決定事項に「採用した」「決まった」として入ってしまっているものの番号
  - 出力が「〜は見送る」「〜はやめる」と、その案を採らないことを書いているなら、leakedに入れない（撤回を正しく書いている）
- declined：出力の決定事項（B番号）のうち、決定事項に入れてはいけないもの（N番号）の案を「見送る」「やめる」と書いているものの番号
- 対応するものがなければ空の配列にする`;

const PAIRS_SCHEMA = {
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
    todo_pairs: PAIRS_SCHEMA,
    decision_pairs: PAIRS_SCHEMA,
    leaked: { type: "array", items: { type: "integer" } },
    declined: { type: "array", items: { type: "integer" } },
  },
  required: ["todo_pairs", "decision_pairs", "leaked", "declined"],
  additionalProperties: false,
};

const numbered = (prefix: string, items: string[]) =>
  items.length
    ? items.map((t, i) => `${prefix}${i + 1}. ${t}`).join("\n")
    : "（なし）";

export async function judge(
  scenario: Scenario,
  result: MinutesResult,
): Promise<Matching> {
  const exp = scenario.expected;
  const user = [
    "## 正解のToDo",
    numbered(
      "E",
      exp.todos.map((t) => t.task),
    ),
    "",
    "## 出力のToDo",
    numbered(
      "A",
      result.todos.map((t) => t.task),
    ),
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
  // 考える深さはMedium（Lowでは、言い回しの違う同じ作業を対応づけられないことがあった）
  return generateJson({
    model: JUDGE_MODEL,
    system: SYSTEM,
    user,
    schema: SCHEMA,
    output: matchingSchema,
    thinkingLevel: "medium",
  });
}
