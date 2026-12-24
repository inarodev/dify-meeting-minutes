// 評価の採点。正解データ（testdata/scenarios）と、Difyのワークフローの出力を比べる。
// ToDo・決定事項の「どれとどれが同じか」の対応づけはLLM（judge.ts）に任せ、担当者と期限はここで機械的に比べる
import { z } from "zod";
import type { MinutesResult } from "@/schemas/minutes";
import type { Scenario } from "@/scripts/testdata/scenario";

/** 対応づけ（番号は1から） */
const pairsSchema = z.array(
  z.object({ expected: z.number(), actual: z.number() }),
);

// declined：撤回された案を「見送る」と書いた出力の決定事項の番号。正しい記録なので、余計な決定事項にも混入にも数えない
export const matchingSchema = z.object({
  todo_pairs: pairsSchema,
  decision_pairs: pairsSchema,
  leaked: z.array(z.number()),
  declined: z.array(z.number()).optional(),
});

export type Pairs = z.infer<typeof pairsSchema>;
export type Matching = z.infer<typeof matchingSchema>;

export type TodoCheck = {
  expected: Scenario["expected"]["todos"][number];
  actual?: MinutesResult["todos"][number];
  assigneeOk: boolean;
  dueOk: boolean;
};

export type Score = {
  typeOk: boolean;
  todos: {
    expected: number;
    actual: number;
    matched: number;
    assigneeOk: number;
    dueOk: number;
  };
  // actual：出力の決定事項の数（撤回された案を「見送る」と書いたもので、正解に対応しないものは除く）
  decisions: {
    expected: number;
    actual: number;
    matched: number;
    leaked: number;
    declined: number;
  };
  todoChecks: TodoCheck[];
  // 正解にないToDo（出力の番号）
  extraTodos: number[];
};

/** 番号が範囲内で、どちらの側も1回しか使わない組だけを残す */
export function cleanPairs(
  pairs: Pairs,
  expectedCount: number,
  actualCount: number,
): Pairs {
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

const compact = (s: string) => s.replace(/\s/g, "");

/**
 * 担当者が合っているか。空白の違いは無視する。
 * 先方の人（Difyに渡すメンバー表にいない人）は、ワークフローが苗字（呼び方）で出すので、苗字が合っていれば正解にする
 */
function sameAssignee(
  actual: string,
  expected: string,
  guests: Map<string, string>,
): boolean {
  if (compact(actual) === compact(expected)) return true;
  const call = guests.get(expected);
  return !!call && compact(actual) === compact(call);
}

// 採点に使う項目だけを受け取る（テストで、必要な項目だけのデータを渡せるようにする）
export type ScoredScenario = Pick<Scenario, "meeting_type" | "expected">;
export type ScoredResult = Pick<
  MinutesResult,
  "meeting_type" | "decisions" | "todos"
>;

/** guests：先方の人のフルネーム → 呼び方 */
export function score(
  scenario: ScoredScenario,
  result: ScoredResult,
  matching: Matching,
  guests = new Map<string, string>(),
): Score {
  const exp = scenario.expected;
  const todoPairs = cleanPairs(
    matching.todo_pairs,
    exp.todos.length,
    result.todos.length,
  );
  const decisionPairs = cleanPairs(
    matching.decision_pairs,
    exp.decisions.length,
    result.decisions.length,
  );
  const leaked = [...new Set(matching.leaked)].filter(
    (n) => n >= 1 && n <= exp.not_decisions.length,
  );
  const pairedDecisions = new Set(decisionPairs.map((p) => p.actual));
  const declined = [...new Set(matching.declined ?? [])].filter(
    (n) => n >= 1 && n <= result.decisions.length && !pairedDecisions.has(n),
  );

  const todoChecks = exp.todos.map((expected, i) => {
    const pair = todoPairs.find((p) => p.expected === i + 1);
    const actual = pair ? result.todos[pair.actual - 1] : undefined;
    return {
      expected,
      actual,
      assigneeOk:
        !!actual && sameAssignee(actual.assignee, expected.assignee, guests),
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
      actual: result.decisions.length - declined.length,
      matched: decisionPairs.length,
      leaked: leaked.length,
      declined: declined.length,
    },
    todoChecks,
    extraTodos: result.todos
      .map((_, i) => i + 1)
      .filter((n) => !matchedActual.has(n)),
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
    typeAccuracy: ratio(
      sum((s) => (s.typeOk ? 1 : 0)),
      scores.length,
    ),
    todoRecall: ratio(
      matched,
      sum((s) => s.todos.expected),
    ),
    todoPrecision: ratio(
      matched,
      sum((s) => s.todos.actual),
    ),
    assigneeAccuracy: ratio(
      sum((s) => s.todos.assigneeOk),
      matched,
    ),
    dueAccuracy: ratio(
      sum((s) => s.todos.dueOk),
      matched,
    ),
    decisionRecall: ratio(
      sum((s) => s.decisions.matched),
      sum((s) => s.decisions.expected),
    ),
    decisionPrecision: ratio(
      sum((s) => s.decisions.matched),
      sum((s) => s.decisions.actual),
    ),
    leaked: sum((s) => s.decisions.leaked),
  };
}
