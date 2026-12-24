// コードノードのテスト。実行：npm test
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { z } from "zod";
import { meetingTypeSchema } from "@/schemas/minutes";
import { loadCodeNode } from "@/dify/code-node";

const vttClean = loadCodeNode("vtt_clean.js");
const prepare = loadCodeNode("prepare.js");
const pickTemplate = loadCodeNode("pick_template.js");
const assemble = loadCodeNode("assemble.js");
const applySpeakers = loadCodeNode("apply_speakers.js");

const MEMBERS = "青木 美咲（青木）\n石川 健太（石川）\n上田 直子（上田）";

describe("vttの時刻の行を取り除く", () => {
  it("Zoomの形式（番号付き、名前: 発言）を、名前ごとにまとめる", () => {
    const body = [
      "WEBVTT",
      "",
      "1",
      "00:00:01.000 --> 00:00:03.000",
      "青木 美咲: おはようございます。",
      "",
      "2",
      "00:00:03.000 --> 00:00:05.000",
      "青木 美咲: 始めます。",
      "",
      "3",
      "00:00:05.500 --> 00:00:07.000",
      "石川 健太: よろしくお願いします",
      "",
    ].join("\n");
    const out = vttClean({ body });
    assert.equal(
      out.text,
      "青木 美咲：おはようございます。始めます。\n石川 健太：よろしくお願いします",
    );
    assert.equal(out.cue_count, 3);
    assert.equal(out.is_vtt, "yes");
  });

  it("Teamsの形式（<v 名前>）、NOTE、タグ、文字参照、CRLFを扱える", () => {
    const body = [
      "﻿WEBVTT",
      "",
      "NOTE これはメモ",
      "",
      "00:00:01.000 --> 00:00:03.000 align:start",
      "<v.loud 上田 直子>バナーは<i>B案</i>で &amp; 進めます</v>",
      "",
      "00:03.500 --> 00:05.000",
      "<v 青木 美咲>了解です</v>",
    ].join("\r\n");
    assert.equal(
      vttClean({ body }).text,
      "上田 直子：バナーはB案で & 進めます\n青木 美咲：了解です",
    );
  });

  it("話者がわからない字幕は、本文だけを並べる", () => {
    const body =
      "WEBVTT\n\n00:00:01.000 --> 00:00:02.000\nこんにちは\n\n00:00:02.000 --> 00:00:03.000\nよろしく";
    assert.equal(vttClean({ body }).text, "こんにちは\nよろしく");
  });

  it("空の本文（URLを読めなかったとき）は空文字", () => {
    assert.deepEqual(vttClean({ body: "" }), {
      text: "",
      cue_count: 0,
      is_vtt: "no",
    });
  });
});

describe("話者名をそろえる", () => {
  const raw = [
    "話者A：本日はありがとうございます。SAMPLE CREATIVEの遠藤です。",
    "話者A：石川さん、進み具合はどうですか。",
    "話者B：はい、順調です。",
    "話者C：上田さんや遠藤さんたちにも聞いてみます。",
    "話者D：よろしくお願いします。",
  ].join("\n");
  const run = (speakers: unknown) => applySpeakers({ raw_text: raw, speakers });

  it("名乗り（その話者自身の発言）と呼びかけ（呼ばれた次の行で答えた）で確かめられた名前だけを使う", () => {
    const out = run([
      { label: "話者A", name: "遠藤", evidence: "SAMPLE CREATIVEの遠藤です" },
      {
        label: "話者B",
        name: "石川",
        evidence: "石川さん、進み具合はどうですか",
      },
    ]);
    assert.equal(
      out.text,
      [
        "遠藤：本日はありがとうございます。SAMPLE CREATIVEの遠藤です。",
        "遠藤：石川さん、進み具合はどうですか。",
        "石川：はい、順調です。",
        "話者C：上田さんや遠藤さんたちにも聞いてみます。",
        "話者D：よろしくお願いします。",
      ].join("\n"),
    );
    assert.equal(out.replaced_lines, 3);
    assert.equal(out.rejected, "");
  });

  it("根拠のない名前・書き起こしにない引用・「さん」付きの自分の発言は却下して、記号のまま残す", () => {
    const out = run([
      {
        label: "話者C",
        name: "遠藤",
        evidence: "遠藤さんたちにも聞いてみます",
      },
      { label: "話者D", name: "小野", evidence: "小野です" },
      { label: "話者B", name: "加藤", evidence: "" },
    ]);
    assert.equal(out.text, raw);
    assert.equal(out.rejected, "話者C=遠藤、話者D=小野、話者B=加藤");
  });

  it("引用の句読点やかぎかっこの違いは無視する", () => {
    const out = run([
      {
        label: "話者A",
        name: "遠藤",
        evidence: "「SAMPLE CREATIVE の遠藤です」",
      },
    ]);
    assert.equal(out.replaced_lines, 2);
  });

  it("名前の判断に失敗した（speakersが空）ときは、元の書き起こしのまま", () => {
    assert.deepEqual(
      applySpeakers({ raw_text: "話者A：こんにちは", speakers: null }),
      {
        text: "話者A：こんにちは",
        replaced_lines: 0,
        rejected: "",
      },
    );
  });
});

describe("本文を整える", () => {
  it("改行と空白を整え、読み取れたかを判定する", () => {
    const out = prepare({
      text: "青木：始めます。  \r\n\r\n\r\n\r\n石川：はい。よろしくお願いします。",
      meeting_date: "2026-12-14",
    });
    assert.equal(
      out.transcript,
      "青木：始めます。\n\n石川：はい。よろしくお願いします。",
    );
    assert.equal(out.status, "ok");
    assert.equal(out.truncated, "no");
  });

  it("日本語の前後の空白を取り除く（英語の単語の間と、行頭の記号のあとは残す）", () => {
    const text =
      "話者A：制作 に 入る 前 の UIUX を 確認 し ます 。\n- 2026年 12月の Web site を 見る";
    assert.equal(
      prepare({ text }).transcript,
      "話者A：制作に入る前のUIUXを確認します。\n- 2026年12月のWeb siteを見る",
    );
  });

  it("文字がほとんどない（画像だけのPDFなど）ときはempty", () => {
    assert.equal(prepare({ text: " \n\n ページ1 " }).status, "empty");
    assert.equal(prepare({ text: null }).status, "empty");
  });

  it("会議の日付を基準日にし、日付の早見表を作る（月曜はじまり）", () => {
    const out = prepare({ text: "x".repeat(30), meeting_date: "2026-12-16" });
    assert.equal(out.reference_date, "2026-12-16");
    const lines = String(out.calendar).split("\n");
    assert.equal(lines[0], "基準日（今日）：2026-12-16（水）");
    assert.equal(lines[1], "明日：2026-12-17（木）");
    assert.match(lines[2], /^今週：2026-12-14（月） .* 2026-12-20（日）$/);
    assert.match(
      lines[3],
      /^来週：2026-12-21（月） 2026-12-22（火） 2026-12-23（水） 2026-12-24（木） 2026-12-25（金）/,
    );
    assert.match(lines[4], /^再来週：2026-12-28（月）/);
    assert.equal(lines[5], "今月末：2026-12-31（木）");
    assert.equal(lines[6], "来月末：2027-01-31（日）");
  });

  it("会議の日付がない・壊れているときは、日本時間の今日を基準日にする", () => {
    // 日本時間では12月17日の0時30分
    const now = "2026-12-16T15:30:00Z";
    assert.equal(prepare({ text: "", now }).reference_date, "2026-12-17");
    assert.equal(
      prepare({ text: "", meeting_date: "2026-02-30", now }).reference_date,
      "2026-12-17",
    );
  });

  it("メンバー表は「名前（呼ばれ方）」「名前,呼ばれ方」「名前だけ」を読める", () => {
    const out = prepare({
      text: "",
      members: "青木 美咲（青木）\n- 石川 健太,石川\n上田 直子\n",
    });
    assert.equal(
      out.members_text,
      "- 青木 美咲（呼ばれ方：青木）\n- 石川 健太（呼ばれ方：石川）\n- 上田 直子（呼ばれ方：上田）",
    );
    assert.equal(prepare({ text: "" }).members_text, "（メンバー表なし）");
    assert.equal(prepare({ text: "" }).glossary_text, "（なし）");
    assert.equal(
      prepare({ text: "", glossary: " 株式会社サンプル物産：中村さん \n" })
        .glossary_text,
      "株式会社サンプル物産：中村さん",
    );
  });

  it("長すぎる本文は切り、判定用の冒頭は4000文字にする", () => {
    const out = prepare({ text: "あ".repeat(70000) });
    assert.equal(out.truncated, "yes");
    assert.equal(String(out.head).length, 4000);
    assert.match(String(out.transcript), /省略）$/);
  });
});

describe("テンプレートを選ぶ", () => {
  it("5つの会議の種類それぞれに、見出しのあるテンプレートがある", () => {
    for (const type of meetingTypeSchema.options) {
      const out = pickTemplate({ classified_type: type });
      assert.equal(out.meeting_type, type);
      assert.match(String(out.template), /^## /m, type);
    }
  });

  it("判定に失敗したとき（空）や、決めた名前以外は「その他」", () => {
    assert.equal(
      pickTemplate({ classified_type: null }).meeting_type,
      "その他",
    );
    assert.equal(
      pickTemplate({ classified_type: "定例会議" }).meeting_type,
      "その他",
    );
  });
});

describe("議事録をまとめる", () => {
  const minutes = {
    title: "Webチーム定例",
    held_at: "2026-12-14 10:00",
    participants: ["青木 美咲", "石川", "上田さん"],
    decisions: ["バナーはB案で進める"],
    body: "## 進捗報告\n- フォームの修正が完了",
    unresolved: ["次回の日程"],
  };

  it("担当者をフルネームにそろえ、期限の形を確かめる", () => {
    const todos = {
      todos: [
        {
          task: "表示速度を確認する",
          assignee: "石川さん",
          due: "2026-12-18",
          due_text: "金曜まで",
          topic: "改修",
          owner_side: "自社",
        },
        {
          task: "バナーを共有する",
          assignee: "上田直子",
          due: "今日中",
          due_text: "",
          topic: "バナー",
          owner_side: "自社",
        },
        {
          task: "資料を探す",
          assignee: "誰か",
          due: "未定",
          due_text: "",
          topic: "",
          owner_side: "自社",
        },
        {
          task: "見積もりを確認する",
          assignee: "佐々木さん",
          due: "2026-02-30",
          due_text: "",
          topic: "",
          owner_side: "先方",
        },
        {
          task: "  ",
          assignee: "青木",
          due: "",
          due_text: "",
          topic: "",
          owner_side: "自社",
        },
      ],
    };
    const out = assemble({
      minutes_result: minutes,
      todo_result: todos,
      chosen_type: "社内定例",
      reference_date: "2026-12-14",
      members: MEMBERS,
    });
    const got = z
      .array(z.object({ assignee: z.string(), due: z.string() }))
      .parse(out.todos)
      .map((t) => [t.assignee, t.due]);
    assert.deepEqual(got, [
      ["石川 健太", "2026-12-18"],
      ["上田 直子", "未定"],
      ["誰か", "未定"],
      ["佐々木", "未定"],
    ]);
    assert.deepEqual(out.participants, ["青木 美咲", "石川 健太", "上田 直子"]);
  });

  it("「未定」「不明」などは担当者を未定にし、確認が必要な事項に載せる", () => {
    const todos = {
      todos: [
        {
          task: "会場を予約する",
          assignee: "不明",
          due: "未定",
          due_text: "",
          topic: "",
          owner_side: "自社",
        },
      ],
    };
    const out = assemble({
      minutes_result: minutes,
      todo_result: todos,
      chosen_type: "社内定例",
      reference_date: "2026-12-14",
      members: MEMBERS,
    });
    assert.deepEqual(out.needs_review, [
      "担当者が決まっていない：会場を予約する",
      "期限が決まっていない：会場を予約する（担当：未定）",
      "結論が出ていない：次回の日程",
    ]);
    const md = String(out.minutes_markdown);
    assert.match(
      md,
      /^# Webチーム定例\n\n- 日時：2026-12-14 10:00\n- 会議の種類：社内定例\n- 参加者：青木 美咲、石川 健太、上田 直子\n\n## 進捗報告/,
    );
    assert.match(
      md,
      /## ToDo\n\n\| ToDo \| 担当者 \| 期限 \| 関連する議題 \|\n\| --- \| --- \| --- \| --- \|\n\| 会場を予約する \| 未定 \| 未定 \|  \|/,
    );
    assert.match(
      md,
      /## 確認が必要な事項\n\n- 担当者が決まっていない：会場を予約する\n/,
    );
  });

  it("お客さんとの打ち合わせは、宿題を自社側・先方側に分ける", () => {
    const todos = {
      todos: [
        {
          task: "見積書を送る",
          assignee: "青木",
          due: "2026-12-18",
          due_text: "",
          topic: "見積もり",
          owner_side: "自社",
        },
        {
          task: "素材を送る",
          assignee: "佐々木",
          due: "2026-12-21",
          due_text: "",
          topic: "素材",
          owner_side: "先方",
        },
      ],
    };
    const md = String(
      assemble({
        minutes_result: minutes,
        todo_result: todos,
        chosen_type: "お客さんとの打ち合わせ",
        reference_date: "2026-12-14",
        members: MEMBERS,
      }).minutes_markdown,
    );
    assert.match(
      md,
      /## 宿題\n\n### 自社側\n\n.*\n.*\n\| 見積書を送る \| 青木 美咲 \| 2026-12-18 \| 見積もり \|\n\n### 先方側\n\n.*\n.*\n\| 素材を送る \| 佐々木 \|/,
    );
  });

  it("日時が読み取れないときは基準日を使い、表のセルの「|」と改行を置き換える", () => {
    const out = assemble({
      minutes_result: { ...minutes, held_at: "昨日の午後", decisions: [] },
      todo_result: {
        todos: [
          {
            task: "A|B\nC",
            assignee: "青木",
            due: "2026-12-18",
            due_text: "",
            topic: "",
            owner_side: "自社",
          },
        ],
      },
      chosen_type: "社内定例",
      reference_date: "2026-12-14",
      members: MEMBERS,
    });
    assert.equal(out.held_at, "2026-12-14");
    assert.equal(out.decisions_summary, "決定事項なし");
    assert.match(
      String(out.minutes_markdown),
      /- 日時：2026-12-14（記録に日時がないため、登録した日）/,
    );
    assert.match(String(out.minutes_markdown), /\| A／B C \| 青木 美咲 \|/);
  });

  it("LLMの答えがない（空の入力）ときも、すべての出力を返す", () => {
    const out = assemble({});
    assert.equal(out.status, "ok");
    assert.deepEqual(out.todos, []);
    assert.equal(out.meeting_type, "その他");
  });
});
