// 評価の採点のテスト。実行：npm test
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { MinutesResult } from "@/lib/minutes-result";
import type { Scenario } from "@/scripts/testdata/scenario";
import { cleanPairs, ratio, score, summarize } from "@/scripts/eval/score";

const scenario = {
  meeting_type: "社内定例",
  expected: {
    decisions: ["A案で進める", "パッチで対応する"],
    todos: [
      { task: "カンプを出す", assignee: "上田 直子", due: "2026-12-10" },
      { task: "遠藤に確認する", assignee: "小野 さくら", due: "2026-12-08" },
      { task: "パッチを当てる", assignee: "石川 健太", due: "2026-12-09" },
    ],
    not_decisions: ["B案で進める"],
    unresolved: [],
  },
} as unknown as Scenario;

const todo = (task: string, assignee: string, due: string) => ({
  task,
  assignee,
  due,
  due_text: "",
  topic: "",
  owner_side: "自社" as const,
});

const result = {
  meeting_type: "社内定例",
  decisions: ["A案をベースにする", "B案で進める"],
  todos: [
    todo("パッチを適用する", "石川健太", "2026-12-09"),
    todo("デザインカンプを提出", "上田 直子", "未定"),
    todo("議事録を送る", "青木 美咲", "未定"),
  ],
} as unknown as MinutesResult;

describe("採点", () => {
  it("対応づいたToDoの担当者（空白の違いは無視）と期限を比べる", () => {
    const s = score(scenario, result, {
      todo_pairs: [
        { expected: 3, actual: 1 },
        { expected: 1, actual: 2 },
      ],
      decision_pairs: [{ expected: 1, actual: 1 }],
      leaked: [1],
    });
    assert.equal(s.typeOk, true);
    assert.deepEqual(s.todos, {
      expected: 3,
      actual: 3,
      matched: 2,
      assigneeOk: 2,
      dueOk: 1,
    });
    assert.deepEqual(s.decisions, {
      expected: 2,
      actual: 2,
      matched: 1,
      leaked: 1,
      declined: 0,
    });
    assert.deepEqual(s.extraTodos, [3]);
    assert.equal(s.todoChecks[1]!.actual, undefined);
  });

  it("撤回された案を「見送る」と書いた決定事項は、余計な決定事項に数えない", () => {
    const s = score(scenario, result, {
      todo_pairs: [],
      decision_pairs: [{ expected: 1, actual: 1 }],
      leaked: [],
      declined: [2, 1, 9],
    });
    // 2は数えない。1は正解に対応しているので数える。9は範囲外なので無視する
    assert.deepEqual(s.decisions, {
      expected: 2,
      actual: 1,
      matched: 1,
      leaked: 0,
      declined: 1,
    });
  });

  it("先方の人は、苗字（呼び方）が合っていれば担当者を正解にする", () => {
    const guestScenario = {
      ...scenario,
      expected: {
        ...scenario.expected,
        todos: [{ task: "素材を送る", assignee: "佐々木 由美", due: "未定" }],
      },
    } as unknown as Scenario;
    const out = {
      ...result,
      todos: [todo("素材を送る", "佐々木", "未定")],
    } as unknown as MinutesResult;
    const matching = {
      todo_pairs: [{ expected: 1, actual: 1 }],
      decision_pairs: [],
      leaked: [],
    };
    assert.equal(score(guestScenario, out, matching).todos.assigneeOk, 0);
    assert.equal(
      score(guestScenario, out, matching, new Map([["佐々木 由美", "佐々木"]]))
        .todos.assigneeOk,
      1,
    );
  });

  it("範囲外の番号や、同じ番号を2回使う組は捨てる", () => {
    assert.deepEqual(
      cleanPairs(
        [
          { expected: 1, actual: 1 },
          { expected: 1, actual: 2 },
          { expected: 2, actual: 1 },
          { expected: 9, actual: 2 },
          { expected: 2, actual: 2 },
        ],
        3,
        2,
      ),
      [
        { expected: 1, actual: 1 },
        { expected: 2, actual: 2 },
      ],
    );
  });

  it("正解も出力も0件なら満点（決定事項がないパターン）", () => {
    assert.equal(ratio(0, 0), 1);
    const empty = {
      meeting_type: "ブレスト",
      expected: { decisions: [], todos: [], not_decisions: [], unresolved: [] },
    } as unknown as Scenario;
    const out = {
      meeting_type: "ブレスト",
      decisions: [],
      todos: [],
    } as unknown as MinutesResult;
    const sum = summarize([
      score(empty, out, { todo_pairs: [], decision_pairs: [], leaked: [] }),
    ]);
    assert.equal(sum.todoRecall, 1);
    assert.equal(sum.decisionPrecision, 1);
  });
});
