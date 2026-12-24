// 議事録のMarkdownを組み立てる。画面で担当者や期限を直したあと、Googleドキュメントに保存する前に作り直すのに使う。
// 組み立て方は、Difyのコードノード（dify/code/assemble.js）と同じ。同じになることをテストで確かめている
import type { Member } from "@/schemas/members";
import {
  type MinutesDraft,
  type MinutesResult,
  type Todo,
  UNDECIDED,
} from "@/schemas/minutes";

/** Difyの結果から、画面で直せる中身だけを取り出す */
export function draftOf(result: MinutesResult): MinutesDraft {
  return {
    title: result.title,
    held_at: result.held_at,
    meeting_type: result.meeting_type,
    participants: result.participants,
    decisions: result.decisions,
    unresolved: result.unresolved,
    body: result.body,
    todos: result.todos,
  };
}

export function isUndecided(todo: Todo): boolean {
  return todo.assignee === UNDECIDED || todo.due === UNDECIDED;
}

/** 担当者の選択肢：未定、メンバー表のフルネーム、議事録に出てきたメンバー表にいない人（お客さんなど） */
export function assigneeOptions(
  members: Member[],
  draft: Pick<MinutesDraft, "todos" | "participants">,
): string[] {
  const names = members.map((m) => m.name);
  const others = [
    ...draft.todos.map((t) => t.assignee),
    ...draft.participants,
  ].filter((a) => a && a !== UNDECIDED && !names.includes(a));
  return [UNDECIDED, ...names, ...new Set(others)];
}

/** 表のセル。改行と「|」は表を崩すので置き換える */
function cell(text: string): string {
  return String(text || "")
    .replace(/\r?\n/g, " ")
    .replace(/\|/g, "／");
}

function todoTable(todos: Todo[]): string {
  if (!todos.length) return "なし";
  return [
    "| ToDo | 担当者 | 期限 | 関連する議題 |",
    "| --- | --- | --- | --- |",
  ]
    .concat(
      todos.map(
        (t) =>
          "| " +
          [t.task, t.assignee, t.due, t.topic].map(cell).join(" | ") +
          " |",
      ),
    )
    .join("\n");
}

/** 「確認が必要な事項」（未定の担当者・期限と、結論が出ていない話題） */
export function reviewItems(
  draft: Pick<MinutesDraft, "todos" | "unresolved">,
): string[] {
  const review: string[] = [];
  for (const t of draft.todos) {
    if (t.assignee === UNDECIDED)
      review.push("担当者が決まっていない：" + t.task);
    if (t.due === UNDECIDED)
      review.push(
        "期限が決まっていない：" + t.task + "（担当：" + t.assignee + "）",
      );
  }
  for (const u of draft.unresolved) review.push("結論が出ていない：" + u);
  return review;
}

export function decisionsSummary(decisions: string[]): string {
  return decisions.length ? decisions.join("／") : "決定事項なし";
}

export function renderMinutes(draft: MinutesDraft): string {
  const review = reviewItems(draft);
  const todoSection =
    draft.meeting_type === "お客さんとの打ち合わせ"
      ? [
          "## 宿題",
          "",
          "### 自社側",
          "",
          todoTable(draft.todos.filter((t) => t.owner_side === "自社")),
          "",
          "### 先方側",
          "",
          todoTable(draft.todos.filter((t) => t.owner_side === "先方")),
        ]
      : ["## ToDo", "", todoTable(draft.todos)];
  return [
    "# " + draft.title,
    "",
    "- 日時：" + draft.held_at,
    "- 会議の種類：" + draft.meeting_type,
    "- 参加者：" +
      (draft.participants.length ? draft.participants.join("、") : "不明"),
    "",
    draft.body,
    "",
    ...todoSection,
    "",
    "## 確認が必要な事項",
    "",
    review.length ? review.map((r) => "- " + r).join("\n") : "なし",
    "",
  ].join("\n");
}
