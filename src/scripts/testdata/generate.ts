// テスト用の会議の台本と正解データを、Geminiで作る（testdata/scenarios/<ID>.json）。
// 実行：npm run testdata:generate（まだないものだけ）／npm run testdata:generate -- 01-fillers --force（作り直す）
// 作ったあとは、npm run testdata:render で音声と文字起こしのファイルにする
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { loadCodeNode } from "@/dify/code-node";
import { errorMessage } from "@/lib/utils";
import { UNDECIDED } from "@/schemas/minutes";
import { generateJson } from "@/scripts/lib/gemini";
import { PATTERNS } from "@/scripts/testdata/patterns";
import type { Pattern } from "@/types/testdata";
import {
  checkScenario,
  loadPeople,
  peopleByCall,
  type Scenario,
  SCENARIO_DIR,
  scenarioSchema,
} from "@/scripts/testdata/scenario";

// 無料枠で使えるうち、性能の高いモデル（無料枠は1日20回ほど。9本なら足りる）
const MODEL = process.env.TESTDATA_MODEL || "gemini-3.8-flash";
const MAX_TRIES = 2;

const SYSTEM = `あなたは、議事録を作るAIのテスト用に、架空の会議の台本と正解データを作る担当者です。
日本の会社の会議らしい、自然な話し言葉の台本を作ってください。

## 台本（lines）
- 1行は1人の1回の発言。speakerは話者の呼ばれ方（苗字）
- 合計で1,200〜1,800文字、40〜70行ほどにする
- 音声合成ソフトで読み上げるので、カギかっこ・丸かっこ・矢印・米印などの記号と絵文字は使わない。数字はアラビア数字で書く。「B案」のような短い英字はよい
- 話者は名前を呼び合う（例：石川さん、どうですか）。文字起こしで話者を見分けられるようにするため
- 冒頭の発言で、何の会議かがわかるようにする
- 実在の会社名・商品名・サービス名・人名は使わない

## 正解データ（expected）
- 正解データは台本の内容だけから決める。台本にないことを足さない
- decisions：この会議で最終的に決まったこと。1つずつ短い文で
- todos：会議の中で誰かがやることになった作業
  - task：「〜する」の形で短く
  - assignee：担当者のフルネーム（メンバー表・ゲストの名前）。台本の中で誰がやるかがはっきりしなければ「${UNDECIDED}」
  - due：台本の中で期限が言われていれば、日付の早見表を見てYYYY-MM-DD。言われていなければ「${UNDECIDED}」
- not_decisions：途中で出たが撤回された案や、途中の結論など、決定事項に入れてはいけないもの
- unresolved：結論が出ないまま終わった話題`;

const GENERATED_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string", description: "会議名" },
    lines: {
      type: "array",
      items: {
        type: "object",
        properties: { speaker: { type: "string" }, text: { type: "string" } },
        required: ["speaker", "text"],
        additionalProperties: false,
      },
    },
    expected: {
      type: "object",
      properties: {
        decisions: { type: "array", items: { type: "string" } },
        todos: {
          type: "array",
          items: {
            type: "object",
            properties: {
              task: { type: "string" },
              assignee: { type: "string" },
              due: { type: "string" },
            },
            required: ["task", "assignee", "due"],
            additionalProperties: false,
          },
        },
        not_decisions: { type: "array", items: { type: "string" } },
        unresolved: { type: "array", items: { type: "string" } },
      },
      required: ["decisions", "todos", "not_decisions", "unresolved"],
      additionalProperties: false,
    },
  },
  required: ["title", "lines", "expected"],
  additionalProperties: false,
};

const generatedSchema = scenarioSchema.pick({
  title: true,
  lines: true,
  expected: true,
});

function userPrompt(p: Pattern, problems: string[]): string {
  const people = loadPeople();
  const byCall = peopleByCall(people);
  const speakers = p.speakers.map((call) => {
    const x = byCall.get(call);
    if (!x) throw new Error(`知らない話者です：${call}`);
    return `- ${x.name}（呼ばれ方：${x.call}、${x.company ?? people.company}、${x.role}）`;
  });
  const members = people.members.map(
    (m) => `- ${m.name}（呼ばれ方：${m.call}、${m.role}）`,
  );
  // 日付の早見表は、Difyのコードノード（本文を整える）と同じものを使う
  const calendar = z.string().parse(
    loadCodeNode("prepare.js")({
      text: "",
      meeting_date: p.held_at.slice(0, 10),
    }).calendar,
  );
  return [
    `会議の種類：${p.meeting_type}`,
    `テストで確かめること：${p.pattern}`,
    `会議の内容：${p.topic}`,
    `日時：${p.held_at}`,
    "",
    "話す人（最初の人が進行役）：",
    ...speakers,
    "",
    "メンバー表（社内の人。台本で名前が出てもよい）：",
    ...members,
    "",
    "日付の早見表：",
    calendar,
    "",
    "台本に必ず入れること：",
    ...p.must.map((m) => `- ${m}`),
    ...(problems.length
      ? [
          "",
          "前回の案には次の問題があったので、直してください：",
          ...problems.map((x) => `- ${x}`),
        ]
      : []),
  ].join("\n");
}

/** 台本の長さと、話者ごとの発言数を確かめる（checkScenarioに加えて） */
function shapeProblems(s: Scenario): string[] {
  const problems: string[] = [];
  const chars = s.lines.reduce((n, l) => n + l.text.length, 0);
  if (chars < 900 || chars > 2400)
    problems.push(`台本の合計が${chars}文字（1,200〜1,800文字にする）`);
  for (const call of s.speakers) {
    if (s.lines.filter((l) => l.speaker === call).length < 2)
      problems.push(`${call}さんの発言が2回未満`);
  }
  if (/[「」『』（）()→※]/.test(s.lines.map((l) => l.text).join("")))
    problems.push("台本に記号（かっこ・矢印など）が入っている");
  return problems;
}

async function generate(p: Pattern) {
  let problems: string[] = [];
  for (let attempt = 1; attempt <= MAX_TRIES; attempt++) {
    console.log(`${p.id}：${MODEL}で生成中（${attempt}回目）…`);
    const started = Date.now();
    const generated = await generateJson({
      model: MODEL,
      system: SYSTEM,
      user: userPrompt(p, problems),
      schema: GENERATED_SCHEMA,
      output: generatedSchema,
    });
    const scenario = scenarioSchema.parse({
      id: p.id,
      pattern: p.pattern,
      meeting_type: p.meeting_type,
      title: generated.title,
      held_at: p.held_at,
      speakers: p.speakers,
      ...(p.noise ? { noise: true } : {}),
      lines: generated.lines,
      expected: generated.expected,
    });
    problems = [
      ...checkScenario(scenario, loadPeople()),
      ...shapeProblems(scenario),
    ];
    const sec = Math.round((Date.now() - started) / 1000);
    if (!problems.length || attempt === MAX_TRIES) {
      writeFileSync(
        join(SCENARIO_DIR, `${p.id}.json`),
        JSON.stringify(scenario, null, 2) + "\n",
      );
      const chars = scenario.lines.reduce((n, l) => n + l.text.length, 0);
      console.log(
        `  → ${scenario.lines.length}行・${chars}文字、決定事項${scenario.expected.decisions.length}・ToDo${scenario.expected.todos.length}（${sec}秒）`,
      );
      if (problems.length)
        console.warn(
          `  ！問題が残っています（手で直す）：\n  - ${problems.join("\n  - ")}`,
        );
      return;
    }
    console.warn(`  問題があったので作り直します：${problems.join("／")}`);
  }
}

const args = process.argv.slice(2);
const force = args.includes("--force");
const ids = args.filter((a) => !a.startsWith("--"));
const targets = PATTERNS.filter((p) =>
  ids.length ? ids.includes(p.id) : true,
);
if (ids.length && targets.length !== ids.length)
  throw new Error(`知らないIDがあります：${ids.join(", ")}`);

for (const p of targets) {
  if (!force && existsSync(join(SCENARIO_DIR, `${p.id}.json`))) {
    console.log(`${p.id}：作成済み（作り直すときは --force）`);
    continue;
  }
  // 1本が失敗しても、残りは続ける
  try {
    await generate(p);
  } catch (error) {
    console.error(`  失敗：${errorMessage(error)}`);
    process.exitCode = 1;
  }
}
