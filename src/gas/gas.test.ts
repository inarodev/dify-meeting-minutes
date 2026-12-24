// GASのコードのうち、Googleのサービスを使わない部分のテスト。実行：npm test
// GASは全部のファイルが1つの場所で動くので、テストでもgas/*.jsをつなげて1つの実行環境で読み込む
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import vm from "node:vm";
import { z } from "zod";
import { renderMembers } from "@/scripts/build-gas";

const dir = join(import.meta.dirname, "../../gas");
const source = readdirSync(dir)
  .filter((name) => name.endsWith(".js"))
  .sort()
  .map((name) => readFileSync(join(dir, name), "utf8"))
  .join("\n");

type Gas = {
  parseMarkdown: (md: string) => Record<string, unknown>[];
  parseBold: (text: string) => { text: string; bold: number[][] };
  decideTaskActions: (
    task: Record<string, unknown>,
    emails: Record<string, string>,
  ) => Record<string, unknown>;
  validateRegister: (req: unknown) => string[];
  taskRow: (...args: unknown[]) => unknown[];
  toDate: (text: string) => Date | null;
  TASK_COLUMNS: string[];
  MEMBERS: { name: string; call: string }[];
};

// vmで読み込んだGASのコードには型がないので、テストで使う関数の形をここで決める
const gas = vm.runInNewContext(
  `${source}\n({ parseMarkdown, parseBold, decideTaskActions, validateRegister, taskRow, toDate, TASK_COLUMNS, MEMBERS })`,
  { console },
) as Gas;

describe("GAS：Markdownをドキュメントの部品に分ける", () => {
  it("見出し・箇条書き・表・段落に分け、表の区切り行は読み飛ばす", () => {
    const md = [
      "# Webチーム定例",
      "",
      "- 日時：2026-12-14",
      "## ToDo",
      "",
      "| ToDo | 担当者 |",
      "| --- | --- |",
      "| 確認する | 石川 健太 |",
      "",
      "まとめの文",
    ].join("\n");
    assert.deepEqual(JSON.parse(JSON.stringify(gas.parseMarkdown(md))), [
      { type: "heading", level: 1, text: "Webチーム定例" },
      { type: "bullet", text: "日時：2026-12-14" },
      { type: "heading", level: 2, text: "ToDo" },
      {
        type: "table",
        rows: [
          ["ToDo", "担当者"],
          ["確認する", "石川 健太"],
        ],
      },
      { type: "paragraph", text: "まとめの文" },
    ]);
  });

  it("**太字**の印を外し、太字の範囲（終わりを含む）を返す", () => {
    assert.deepEqual(
      JSON.parse(JSON.stringify(gas.parseBold("**青木**：始めます"))),
      { text: "青木：始めます", bold: [[0, 1]] },
    );
    assert.deepEqual(
      JSON.parse(JSON.stringify(gas.parseBold("閉じない**太字"))),
      { text: "閉じない太字", bold: [] },
    );
  });
});

describe("GAS：カレンダーとメールが必要か", () => {
  const emails = { "石川 健太": "demo@example.com" };
  const base = {
    担当者: "石川 健太",
    期限: "2026-12-18",
    ステータス: "未着手",
    "カレンダー登録（オプション）": "あり",
    "メール通知（オプション）": "あり",
    カレンダー登録済み: "",
    通知済み: "",
  };

  it("担当者がメンバー表にいて、期限が日付なら、オプションに従う", () => {
    const a = gas.decideTaskActions(base, emails);
    assert.equal(a.calendar, true);
    assert.equal(a.mail, true);
    assert.equal(a.email, "demo@example.com");
    assert.equal(
      gas.decideTaskActions(
        { ...base, "メール通知（オプション）": "なし" },
        emails,
      ).mail,
      false,
    );
  });

  it("担当者・期限が未定、先方の人、完了、済みの印があるときは何もしない", () => {
    const none = (task: Record<string, unknown>) => {
      const a = gas.decideTaskActions({ ...base, ...task }, emails);
      return !a.calendar && !a.mail;
    };
    assert.ok(none({ 担当者: "未定" }));
    assert.ok(none({ 担当者: "佐々木 由美" }));
    assert.ok(none({ 期限: "未定" }));
    assert.ok(none({ ステータス: "完了" }));
    assert.ok(
      none({
        カレンダー登録済み: "2026-12-16 10:00",
        通知済み: "2026-12-16 10:00",
      }),
    );
  });

  it("シートの期限がDate（日付のセル）でも判断できる", () => {
    assert.equal(
      gas.decideTaskActions({ ...base, 期限: new Date(2026, 11, 18) }, emails)
        .calendar,
      true,
    );
  });
});

describe("GAS：登録の内容", () => {
  const meeting = {
    title: "定例",
    held_at: "2026-12-14 10:00",
    meeting_type: "社内定例",
    minutes_markdown: "# 定例",
  };

  it("足りない項目を見つける", () => {
    // GASの実行環境で作った配列なので、JSONを通して比べる
    const errors = (req: unknown) =>
      z
        .array(z.string())
        .parse(JSON.parse(JSON.stringify(gas.validateRegister(req))));
    assert.deepEqual(errors({ meeting, todos: [] }), []);
    assert.deepEqual(errors({ meeting: { title: "定例" }, todos: [{}] }), [
      "meeting.held_atがありません",
      "meeting.meeting_typeがありません",
      "meeting.minutes_markdownがありません",
      "todos[0].taskがありません",
    ]);
  });

  it("タスク表の行は列の順に並び、期限は日付、未定はそのまま、オプションは「あり・なし」", () => {
    const row = gas.taskRow(
      {
        task: "確認する",
        assignee: "",
        due: "2026-12-18",
        topic: "改修",
        owner_side: "自社",
      },
      0,
      meeting,
      "M-261214-100000",
      { calendar: true, email: false },
      "2026-12-14 10:30",
    );
    const get = (name: string) => row[gas.TASK_COLUMNS.indexOf(name)];
    assert.equal(row.length, gas.TASK_COLUMNS.length);
    assert.equal(get("タスクID"), "M-261214-100000-01");
    assert.equal(get("担当者"), "未定");
    assert.ok(
      get("期限") instanceof Date ||
        Object.prototype.toString.call(get("期限")) === "[object Date]",
    );
    assert.equal(get("元の会議"), "2026-12-14 定例");
    assert.equal(get("カレンダー登録（オプション）"), "あり");
    assert.equal(get("メール通知（オプション）"), "なし");
    const undecided = gas.taskRow(
      { task: "x", assignee: "石川 健太", due: "未定" },
      1,
      meeting,
      "M",
      {},
      "",
    );
    assert.equal(undecided[gas.TASK_COLUMNS.indexOf("期限")], "未定");
  });

  it("存在しない日付は期限にしない", () => {
    assert.equal(gas.toDate("2026-02-30"), null);
  });
});

describe("GAS：メンバー表の初期値", () => {
  it("gas/members.jsが最新（npm run build:gasで作り直したもの）で、メールアドレスを含まない", () => {
    assert.equal(
      readFileSync(join(dir, "members.js"), "utf8"),
      renderMembers(),
    );
    assert.doesNotMatch(renderMembers(), /@/);
    assert.ok(gas.MEMBERS.length >= 1);
  });
});
