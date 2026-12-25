import type { MinutesResult } from "@/schemas/minutes";
import type { RunInfo } from "@/scripts/lib/run-minutes";
import type { Scenario } from "@/scripts/testdata/scenario";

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

// 採点に使う項目だけを受け取る（テストで、必要な項目だけのデータを渡せるようにする）
export type ScoredScenario = Pick<Scenario, "meeting_type" | "expected">;
export type ScoredResult = Pick<
  MinutesResult,
  "meeting_type" | "decisions" | "todos"
>;

export type Row = {
  id: string;
  format: string;
  scenario: Scenario;
  run?: RunInfo;
  score?: Score;
  error?: string;
};
