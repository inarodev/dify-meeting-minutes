// テスト用の会議のシナリオ（台本と正解データ）の形と、読み込み・チェック
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { MEETING_TYPES } from "../../src/lib/meeting-types.ts";

export const ROOT = join(import.meta.dirname, "../..");
export const SCENARIO_DIR = join(ROOT, "testdata/scenarios");
export const OUT_DIR = join(ROOT, "testdata/out");

const DATE = /^\d{4}-\d{2}-\d{2}$/;
export const UNDECIDED = "未定";

const todoSchema = z.object({
  task: z.string().min(1),
  // メンバー表・ゲストの名前（フルネーム）か「未定」
  assignee: z.string().min(1),
  // YYYY-MM-DDか「未定」
  due: z.string().refine((v) => v === UNDECIDED || DATE.test(v), "YYYY-MM-DDか「未定」"),
});

export const scenarioSchema = z.object({
  id: z.string().regex(/^\d{2}-[a-z0-9-]+$/),
  pattern: z.string().min(1),
  meeting_type: z.enum(MEETING_TYPES),
  title: z.string().min(1),
  held_at: z.string().regex(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/),
  // 話す人（呼ばれ方。data/members.jsonのcall）
  speakers: z.array(z.string()).min(1),
  // trueなら、音声に雑音を混ぜ、話者ごとに音量を変える
  noise: z.boolean().optional(),
  lines: z.array(z.object({ speaker: z.string(), text: z.string().min(1) })).min(1),
  expected: z.object({
    decisions: z.array(z.string()),
    todos: z.array(todoSchema),
    // 決定事項に入れてはいけないもの（撤回された案、途中の結論など）
    not_decisions: z.array(z.string()).default([]),
    // あいまいなまま終わった話題
    unresolved: z.array(z.string()).default([]),
  }),
});

export type Scenario = z.infer<typeof scenarioSchema>;

type Person = { name: string; call: string; role: string; voice: string; company?: string };
export type People = { company: string; members: Person[]; guests: Person[] };

export function loadPeople(): People {
  return JSON.parse(readFileSync(join(ROOT, "data/members.json"), "utf8")) as People;
}

/** 呼ばれ方 → 人 */
export function peopleByCall(people: People): Map<string, Person> {
  return new Map([...people.members, ...people.guests].map((p) => [p.call, p]));
}

export function loadScenario(id: string): Scenario {
  return scenarioSchema.parse(JSON.parse(readFileSync(join(SCENARIO_DIR, `${id}.json`), "utf8")));
}

export function scenarioIds(): string[] {
  return readdirSync(SCENARIO_DIR)
    .filter((name) => name.endsWith(".json"))
    .map((name) => name.replace(/\.json$/, ""))
    .sort();
}

/** 台本と正解データの食い違いを探す。問題がなければ空の配列 */
export function checkScenario(s: Scenario, people: People): string[] {
  const problems: string[] = [];
  const byCall = peopleByCall(people);
  const names = new Set([...byCall.values()].map((p) => p.name));
  for (const call of s.speakers) if (!byCall.has(call)) problems.push(`メンバー表にいない話者：${call}`);
  const voices = s.speakers.map((call) => byCall.get(call)?.voice);
  if (new Set(voices).size !== voices.length) problems.push("同じ声の話者がいる");
  s.lines.forEach((line, i) => {
    if (!s.speakers.includes(line.speaker)) problems.push(`${i + 1}行目：話者の一覧にない人（${line.speaker}）`);
  });
  for (const todo of s.expected.todos) {
    if (todo.assignee !== UNDECIDED && !names.has(todo.assignee)) {
      problems.push(`ToDoの担当者がフルネームでない：${todo.assignee}（${todo.task}）`);
    }
    if (todo.due !== UNDECIDED && todo.due < s.held_at.slice(0, 10)) {
      problems.push(`ToDoの期限が会議より前：${todo.due}（${todo.task}）`);
    }
  }
  return problems;
}
