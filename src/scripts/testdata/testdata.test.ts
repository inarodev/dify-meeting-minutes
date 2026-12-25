// テストデータの部品（WAV、文字起こしの形式、台本のチェック）のテスト。実行：npm test
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { loadCodeNode } from "@/dify/code-node";
import { PATTERNS } from "@/scripts/testdata/patterns";
import { splitCues, toTxt, toVtt, vttTime } from "@/scripts/testdata/formats";
import {
  checkScenario,
  loadPeople,
  peopleByCall,
  type Scenario,
  weekdayProblems,
} from "@/scripts/testdata/scenario";
import {
  concat,
  gain,
  readWav,
  seededRandom,
  silence,
  writeWav,
} from "@/scripts/testdata/wav";
import type { Timed } from "@/types/testdata";

const scenario: Scenario = {
  id: "99-test",
  pattern: "テスト",
  meeting_type: "社内定例",
  title: "テストの会議",
  held_at: "2026-12-14 10:00",
  speakers: ["青木", "石川"],
  lines: [
    { speaker: "青木", text: "始めます。石川さん、どうですか。" },
    { speaker: "石川", text: "12月18日の金曜日までに終わります。" },
  ],
  expected: {
    decisions: [],
    todos: [{ task: "確認する", assignee: "石川 健太", due: "2026-12-18" }],
    not_decisions: [],
    unresolved: [],
  },
};

describe("WAV", () => {
  it("書き出して読み直すと同じ音になる", () => {
    const samples = Int16Array.from([0, 1000, -1000, 32767, -32768]);
    const back = readWav(writeWav({ sampleRate: 22050, samples }));
    assert.equal(back.sampleRate, 22050);
    assert.deepEqual([...back.samples], [...samples]);
  });

  it("無音・連結・音量（はみ出しは上限で止める）", () => {
    assert.equal(silence(22050, 1000).length, 22050);
    assert.deepEqual(
      [...concat([Int16Array.from([1, 2]), Int16Array.from([3])])],
      [1, 2, 3],
    );
    assert.deepEqual(
      [...gain(Int16Array.from([100, 30000, -30000]), 2)],
      [200, 32767, -32768],
    );
  });

  it("同じ種からは同じ乱数の並び", () => {
    const a = seededRandom("01-fillers");
    const b = seededRandom("01-fillers");
    assert.deepEqual([a(), a(), a()], [b(), b(), b()]);
  });
});

describe("文字起こしの形式", () => {
  const timed: Timed[] = [
    {
      speaker: "青木",
      name: "青木 美咲",
      text: "始めます。石川さん、どうですか。",
      startMs: 600,
      endMs: 4600,
    },
    {
      speaker: "石川",
      name: "石川 健太",
      text: "大丈夫です",
      startMs: 5000,
      endMs: 6000,
    },
  ];

  it("vttの時刻はhh:mm:ss.mmm", () => {
    assert.equal(vttTime(3723456), "01:02:03.456");
  });

  it("1行を文ごとの字幕に分け、時間を文字数で割り振る", () => {
    const cues = splitCues(timed[0]);
    assert.deepEqual(
      cues.map((c) => [c.text, c.startMs, c.endMs]),
      [
        ["始めます。", 600, 1850],
        ["石川さん、どうですか。", 1850, 4600],
      ],
    );
  });

  it("ZoomとTeamsのvttは、Difyのコードノードで同じ文字起こしに戻る", () => {
    const clean = loadCodeNode("vtt_clean.js");
    const expected =
      "青木 美咲：始めます。石川さん、どうですか。\n石川 健太：大丈夫です";
    assert.equal(clean({ body: toVtt(timed, "zoom") }).text, expected);
    assert.equal(clean({ body: toVtt(timed, "teams") }).text, expected);
  });

  it("txtは見出し（会議名・日時・参加者）と「呼ばれ方：発言」", () => {
    assert.equal(
      toTxt(scenario, loadPeople()),
      "会議名：テストの会議\n日時：2026-12-14 10:00\n参加者：青木 美咲、石川 健太\n\n青木：始めます。石川さん、どうですか。\n石川：12月18日の金曜日までに終わります。\n",
    );
  });
});

describe("台本のチェック", () => {
  it("問題のない台本は空の配列", () => {
    assert.deepEqual(checkScenario(scenario, loadPeople()), []);
  });

  it("話者・担当者・期限・曜日の食い違いを見つける", () => {
    const bad: Scenario = {
      ...scenario,
      lines: [
        ...scenario.lines,
        { speaker: "上田", text: "1月22日の木曜日に公開します。" },
      ],
      expected: {
        ...scenario.expected,
        todos: [{ task: "確認する", assignee: "石川", due: "2026-12-01" }],
      },
    };
    assert.deepEqual(checkScenario(bad, loadPeople()), [
      "3行目：話者の一覧にない人（上田）",
      "ToDoの担当者がフルネームでない：石川（確認する）",
      "ToDoの期限が会議より前：2026-12-01（確認する）",
      "1月22日の木曜：2027年1月22日は金曜日",
    ]);
  });

  it("曜日のチェックは「（金）」の書き方も見る", () => {
    assert.deepEqual(
      weekdayProblems({
        ...scenario,
        lines: [{ speaker: "青木", text: "12月18日（金）と12月19日（金）" }],
      }),
      ["12月19日（金）：2026年12月19日は土曜日"],
    );
  });

  it("9パターンの話者はメンバー表にいて、同じ会議で声が重ならない", () => {
    const byCall = peopleByCall(loadPeople());
    assert.equal(PATTERNS.length, 9);
    for (const p of PATTERNS) {
      const voices = p.speakers.map((call) => byCall.get(call)?.voice);
      assert.ok(voices.every(Boolean), p.id);
      assert.equal(new Set(voices).size, voices.length, p.id);
    }
  });
});
