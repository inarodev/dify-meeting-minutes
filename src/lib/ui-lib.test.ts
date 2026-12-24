import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { loadCodeNode } from "@/dify/code-node";
import { parseInline, parseMarkdown } from "@/lib/markdown-blocks";
import { type MinutesDraft, renderMinutes, reviewItems } from "@/lib/minutes";
import { stageOfNode, stagesFor } from "@/lib/progress";
import { checkUpload, validDate } from "@/lib/upload-check";

const assemble = loadCodeNode("assemble.js");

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
      const draft: MinutesDraft = {
        title: out.title as string,
        held_at: out.held_at as string,
        meeting_type: type,
        participants: out.participants as string[],
        decisions: out.decisions as string[],
        unresolved: out.unresolved as string[],
        body: out.body as string,
        todos: out.todos as MinutesDraft["todos"],
      };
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
      todos: [
        {
          task: "原稿を送る",
          assignee: "未定",
          due: "未定",
          due_text: "",
          topic: "",
          owner_side: "自社",
        },
      ],
    };
    assert.equal(reviewItems(draft).length, 2);
    draft.todos[0] = {
      ...draft.todos[0],
      assignee: "青木 美咲",
      due: "2026-12-10",
    };
    assert.deepEqual(reviewItems(draft), []);
    assert.match(
      renderMinutes(draft),
      /\| 原稿を送る \| 青木 美咲 \| 2026-12-10 \|/,
    );
    assert.match(renderMinutes(draft), /## 確認が必要な事項\n\nなし/);
  });
});

describe("Markdownを表示用のブロックに分ける", () => {
  it("見出し・箇条書き・表・段落・コードブロック", () => {
    const blocks = parseMarkdown(
      "# 題\n\n- 日時：12月7日\n- **大事**なこと\n\n本文の1行目\n2行目\n\n| A | B |\n| --- | --- |\n| 1 | 2 |\n\n```text\n話者A：はい\n```\n### 小見出し",
    );
    assert.deepEqual(
      blocks.map((b) => b.type),
      ["heading", "list", "paragraph", "table", "code", "heading"],
    );
    assert.deepEqual(blocks[3], {
      type: "table",
      header: ["A", "B"],
      rows: [["1", "2"]],
    });
    assert.deepEqual(blocks[4], { type: "code", text: "話者A：はい" });
  });

  it("太字を分ける", () => {
    assert.deepEqual(parseInline("**決定**：A案"), [
      { text: "決定", bold: true },
      { text: "：A案", bold: false },
    ]);
  });
});

describe("進み具合の段階", () => {
  it("音声だけ「話者の名前をそろえる」がある", () => {
    assert.ok(stagesFor("audio").some((s) => s.key === "speakers"));
    assert.ok(!stagesFor("document").some((s) => s.key === "speakers"));
  });

  it("DSLのすべてのノードが、どれかの段階に入っている", async () => {
    const { parse } = await import("yaml");
    const { readFileSync } = await import("node:fs");
    const dsl = parse(
      readFileSync(
        new URL("../../dify/meeting-minutes.yml", import.meta.url),
        "utf8",
      ),
    );
    for (const node of dsl.workflow.graph.nodes as { id: string }[]) {
      assert.ok(stageOfNode(node.id), `段階が決まっていないノード：${node.id}`);
    }
  });
});

describe("アップロードするファイルのチェック", () => {
  it("形式とサイズ", () => {
    assert.equal(checkUpload("meeting.mp3", 10 * 1024 * 1024), null);
    assert.equal(checkUpload("minutes.PDF", 1024), null);
    assert.match(checkUpload("photo.png", 1024) ?? "", /読み込めません/);
    assert.match(checkUpload("big.wav", 51 * 1024 * 1024) ?? "", /50MBまで/);
    assert.match(checkUpload("big.pdf", 16 * 1024 * 1024) ?? "", /15MBまで/);
    assert.match(checkUpload("empty.txt", 0) ?? "", /空/);
  });
});

describe("NDJSONを読む", () => {
  it("行の途中で切れて届いても、1行ずつ読める", async () => {
    const { readNdjson } = await import("@/lib/ndjson");
    const chunks = ['{"a":1}\n{"b"', ":2}\n", '{"c":3}'];
    const stream = new ReadableStream<Uint8Array>({
      start(c) {
        for (const chunk of chunks) c.enqueue(new TextEncoder().encode(chunk));
        c.close();
      },
    });
    const out = [];
    for await (const item of readNdjson(stream)) out.push(item);
    assert.deepEqual(out, [{ a: 1 }, { b: 2 }, { c: 3 }]);
  });
});

describe("日付のチェック", () => {
  it("範囲内の実在する日付だけを受け付ける", () => {
    assert.equal(validDate("2026-12-11"), true);
    assert.equal(validDate("0011-12-16"), false);
    assert.equal(validDate("2026-02-30"), false);
    assert.equal(validDate("2026-1-5"), false);
  });
});
