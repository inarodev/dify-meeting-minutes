import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseInline, parseMarkdown } from "@/lib/markdown-blocks";

describe("Markdownを表示用のブロックに分ける", () => {
  it("見出し・箇条書き・表・段落・コードブロック", () => {
    const blocks = parseMarkdown(
      "# 題\n\n- 日時：12月7日\n- **大事**なこと\n\n本文の1行目\n2行目\n\n| A | B |\n| --- | --- |\n| 1 | 2 |\n\n```text\n話者A：はい\n```\n### 小見出し",
    );
    assert.deepEqual(
      blocks.map((b) => b.type),
      ["heading", "list", "paragraph", "table", "code", "heading"],
    );
    assert.deepEqual(blocks[0], { type: "heading", level: 1, text: "題" });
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
