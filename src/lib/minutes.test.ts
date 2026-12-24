import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { loadCodeNode } from "@/dify/code-node";
import { assigneeOptions, renderMinutes, reviewItems } from "@/lib/minutes";
import { type MinutesDraft, minutesDraftSchema } from "@/schemas/minutes";

const assemble = loadCodeNode("assemble.js");

const TODO = {
  task: "原稿を送る",
  assignee: "未定",
  due: "未定",
  due_text: "",
  topic: "",
  owner_side: "自社",
} as const;

describe("議事録のMarkdown（画面で直したあとに作り直す）", () => {
  const minutes = {
    title: "Webチーム週次定例",
    held_at: "2026-12-07 10:00",
    participants: ["青木", "石川"],
    decisions: ["A案で進める"],
    unresolved: ["コピーの方針"],
    body: "## 進捗報告\n\n- 上田がデザインを作った",
  };
  const todos = {
    todos: [
      {
        task: "デザインカンプを提出する",
        assignee: "上田",
        due: "2026-12-10",
        due_text: "木曜",
        topic: "改修",
        owner_side: "自社",
      },
      {
        task: "原稿を送る",
        assignee: "佐々木",
        due: "未定",
        due_text: "",
        topic: "原稿",
        owner_side: "先方",
      },
    ],
  };
  const members = "青木 美咲（青木）\n石川 健太（石川）\n上田 直子（上田）";

  for (const type of ["社内定例", "お客さんとの打ち合わせ"] as const) {
    it(`Difyのコードノードと同じMarkdownになる（${type}）`, () => {
      const out = assemble({
        minutes_result: minutes,
        todo_result: todos,
        chosen_type: type,
        reference_date: "2026-12-07",
        members,
      });
      const draft = minutesDraftSchema.parse({ ...out, meeting_type: type });
      assert.equal(renderMinutes(draft), out.minutes_markdown);
      assert.deepEqual(reviewItems(draft), out.needs_review);
    });
  }

  it("担当者と期限を直すと、確認が必要な事項から消える", () => {
    const draft: MinutesDraft = {
      title: "t",
      held_at: "2026-12-07",
      meeting_type: "社内定例",
      participants: [],
      decisions: [],
      unresolved: [],
      body: "",
      todos: [TODO],
    };
    assert.equal(reviewItems(draft).length, 2);
    draft.todos[0] = { ...TODO, assignee: "青木 美咲", due: "2026-12-10" };
    assert.deepEqual(reviewItems(draft), []);
    assert.match(
      renderMinutes(draft),
      /\| 原稿を送る \| 青木 美咲 \| 2026-12-10 \|/,
    );
    assert.match(renderMinutes(draft), /## 確認が必要な事項\n\nなし/);
  });
});

describe("担当者の選択肢", () => {
  it("未定・メンバー表・メンバー表にいない人の順で、重ねない", () => {
    const members = [
      { name: "青木 美咲", call: "青木" },
      { name: "石川 健太", call: "石川" },
    ];
    const options = assigneeOptions(members, {
      participants: ["青木 美咲", "佐々木"],
      todos: [
        { ...TODO, assignee: "佐々木" },
        { ...TODO, assignee: "石川 健太" },
      ],
    });
    assert.deepEqual(options, ["未定", "青木 美咲", "石川 健太", "佐々木"]);
  });
});
