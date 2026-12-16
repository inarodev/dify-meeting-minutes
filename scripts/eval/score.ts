// 評価の採点。正解データ（testdata/scenarios）と、Difyのワークフローの出力を比べる。
// ToDo・決定事項の「どれとどれが同じか」の対応づけはLLM（judge.ts）に任せ、担当者と期限はここで機械的に比べる
import type { MinutesResult } from "../../src/lib/minutes-result.ts";
import type { Scenario } from "../testdata/scenario.ts";

/** 対応づけ（番号は1から） */
export type Pairs = { expected: number; actual: number }[];
export type Matching = { todo_pairs: Pairs; decision_pairs: Pairs; leaked: number[] };

export type TodoCheck = {
  expected: Scenario["expected"]["todos"][number];
  actual?: MinutesResult["todos"][number];
  assigneeOk: boolean;
  dueOk: boolean;
};

export type Score = {
  typeOk: boolean;
  todos: { expected: number; actual: number; matched: number; assigneeOk: number; dueOk: number };
  decisions: { expected: number; actual: number; matched: number; leaked: number };
  todoChecks: TodoCheck[];
  // 正解にないToDo（出力の番号）
  extraTodos: number[];
};

/** 番号が範囲内で、どちらの側も1回しか使わない組だけを残す */
export function cleanPairs(pairs: Pairs, expectedCount: number, actualCount: number): Pairs {
  const usedE = new Set<number>();
  const usedA = new Set<number>();
  return pairs.filter((p) => {
    const ok =
      Number.isInteger(p.expected) &&
      Number.isInteger(p.actual) &&
      p.expected >= 1 &&
      p.expected <= expectedCount &&
      p.actual >= 1 &&
      p.actual <= actualCount &&
      !usedE.has(p.expected) &&
      !usedA.has(p.actual);
    if (ok) {
      usedE.add(p.expected);
      usedA.add(p.actual);
    }
    return ok;
  });
}

const same = (a: string, b: string) => a.replace(/\s/g, "") === b.replace(/\s/g, "");

export function score(scenario: Scenario, result: MinutesResult, matching: Matching): Score {
  const exp = scenario.expected;
  const todoPairs = cleanPairs(matching.todo_pairs, exp.todos.length, result.todos.length);
  const decisionPairs = cleanPairs(matching.decision_pairs, exp.decisions.length, result.decisions.length);
  const leaked = [...new Set(matching.leaked)].filter((n) => n >= 1 && n <= exp.not_decisions.length);

  const todoChecks = exp.todos.map((expected, i) => {
    const pair = todoPairs.find((p) => p.expected === i + 1);
    const actual = pair ? result.todos[pair.actual - 1] : undefined;
    return {
      expected,
      actual,
      assigneeOk: !!actual && same(actual.assignee, expected.assignee),
      dueOk: !!actual && actual.due === expected.due,
    };
  });
  const matchedActual = new Set(todoPairs.map((p) => p.actual));

  return {
    typeOk: result.meeting_type === scenario.meeting_type,
    todos: {
      expected: exp.todos.length,
      actual: result.todos.length,
      matched: todoPairs.length,
      assigneeOk: todoChecks.filter((c) => c.assigneeOk).length,
      dueOk: todoChecks.filter((c) => c.dueOk).length,
    },
    decisions: {
      expected: exp.decisions.length,
      actual: result.decisions.length,
      matched: decisionPairs.length,
      leaked: leaked.length,
    },
    todoChecks,
    extraTodos: result.todos.map((_, i) => i + 1).filter((n) => !matchedActual.has(n)),
  };
}

/** 割合。分母が0のとき（正解も出力も0件など）は満点にする */
export function ratio(n: number, d: number): number {
  return d === 0 ? 1 : n / d;
}

export const percent = (x: number) => `${Math.round(x * 100)}%`;

/** 全体のまとめ（シナリオをまたいだ合計で割る） */
export function summarize(scores: Score[]) {
  const sum = (f: (s: Score) => number) => scores.reduce((n, s) => n + f(s), 0);
  const matched = sum((s) => s.todos.matched);
  return {
    runs: scores.length,
    typeAccuracy: ratio(sum((s) => (s.typeOk ? 1 : 0)), scores.length),
    todoRecall: ratio(matched, sum((s) => s.todos.expected)),
    todoPrecision: ratio(matched, sum((s) => s.todos.actual)),
    assigneeAccuracy: ratio(sum((s) => s.todos.assigneeOk), matched),
    dueAccuracy: ratio(sum((s) => s.todos.dueOk), matched),
    decisionRecall: ratio(sum((s) => s.decisions.matched), sum((s) => s.decisions.expected)),
    decisionPrecision: ratio(sum((s) => s.decisions.matched), sum((s) => s.decisions.actual)),
    leaked: sum((s) => s.decisions.leaked),
  };
}
