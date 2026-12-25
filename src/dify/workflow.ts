// 本番のワークフロー（dify/meeting-minutes.yml）。流れ：
//   1. ファイルの種類で分ける：音声 → Geminiで書き起こす／vtt → URLから読み、時刻の行を取り除く／そのほか → 文書抽出
//   2. 本文を整え、読み取れたかを見る（画像だけのPDFなどは「読み取れなかった」で終える）
//   3. 会議の種類を判定し、種類ごとのテンプレートを選ぶ
//   4. 議事録とToDoを、2つのLLMで同時に作る
//   5. コードノードで1つの議事録にまとめ、JSONで返す（書き込みは、人が確認したあとにNext.jsからGASで行う）
import { FILE_KINDS } from "@/lib/file-formats";
import { meetingTypeSchema, ownerSideSchema } from "@/schemas/minutes";
import { Graph, workflowDsl } from "@/dify/graph";
import {
  aggregator,
  codeNode,
  docExtractor,
  end,
  gemini,
  httpGet,
  ifElse,
  llm,
  prompt,
  schema,
  start,
  structuredLlm,
  withFallback,
} from "@/dify/nodes";

export const APP_NAME = "議事録・タスク自動化";

// 無料枠だけで動かす。無料枠の回数（1分15回・1日500回）はモデルごとに別なので、用途で分ける
const WRITE_MODEL = "gemini-3.5-flash-lite"; // 書き起こし・議事録・ToDo
const CLASSIFY_MODEL = "gemini-3.1-flash-lite"; // 会議の種類の判定

const FILE = ["start", "meeting_file"];

/** 議事録のLLMの答えの形 */
export const MINUTES_SCHEMA = schema.object({
  title: schema.string("会議名"),
  held_at: schema.string(
    "会議の日時（YYYY-MM-DD HH:MMかYYYY-MM-DD）。読み取れなければ空文字",
  ),
  participants: schema.strings("参加者の名前。メンバー表にいる人はフルネーム"),
  decisions: schema.strings(
    "決定事項。最後に決まった内容だけ。なければ空の配列",
  ),
  body: schema.string(
    "テンプレートの見出しに沿った議事録の本文（Markdown）。ToDoの一覧は入れない",
  ),
  unresolved: schema.strings("結論が出ないまま終わった話題。なければ空の配列"),
});

/** ToDoのLLMの答えの形 */
export const TODOS_SCHEMA = schema.object({
  todos: {
    type: "array",
    description: "ToDoの一覧。なければ空の配列",
    items: schema.object({
      task: schema.string("作業の内容（〜する）"),
      assignee: schema.string(
        "担当者。メンバー表にいる人はフルネーム、いない人は敬称を外した呼び方、決まっていなければ「未定」",
      ),
      due: schema.string("期限（YYYY-MM-DD）。決まっていなければ「未定」"),
      due_text: schema.string(
        "期限について会話で言われたままの言葉。なければ空文字",
      ),
      topic: schema.string("関連する議題"),
      owner_side: schema.string(
        "自社の作業か、お客さんの作業か",
        ownerSideSchema.options,
      ),
    }),
  },
});

/** 議事録とToDoのLLMに渡す材料（userのメッセージ） */
const CONTEXT = [
  "会議の種類：{{#pick_template.meeting_type#}}",
  "",
  "日付の早見表：",
  "{{#prepare.calendar#}}",
  "",
  "メンバー表（社内の人）：",
  "{{#prepare.members_text#}}",
  "",
  "用語・参加者のメモ（社外の人・社名・製品名などの正しい書き方）：",
  "{{#prepare.glossary_text#}}",
].join("\n");

export function buildWorkflow() {
  const g = new Graph();

  g.add(
    "start",
    0,
    2,
    start("開始", [
      {
        variable: "meeting_file",
        label: "会議のファイル",
        type: "file",
        required: true,
        allowed_file_types: [...FILE_KINDS],
      },
      // 「名前（呼ばれ方）」を1行に1人。担当者の名前をそろえるのに使う
      {
        variable: "members",
        label: "メンバー表",
        type: "paragraph",
        required: false,
        max_length: 2000,
      },
      // 期限の「来週の金曜」などを日付にするときの基準日（YYYY-MM-DD）。空なら今日
      {
        variable: "meeting_date",
        label: "会議の日付",
        type: "text-input",
        required: false,
        max_length: 10,
      },
      // 社外の参加者・社名・製品名などのメモ。書き起こしで固有名詞を聞き違えないための手がかり
      {
        variable: "glossary",
        label: "用語・参加者のメモ",
        type: "paragraph",
        required: false,
        max_length: 1000,
      },
    ]),
  );

  // 1. ファイルの種類で分ける
  g.add(
    "file_kind",
    1,
    2,
    ifElse("ファイルの種類", [
      [
        "audio",
        [{ selector: [...FILE, "type"], operator: "in", value: ["audio"] }],
      ],
      [
        "vtt",
        [
          {
            selector: [...FILE, "extension"],
            operator: "contains",
            value: "vtt",
          },
        ],
      ],
    ]),
  );
  g.link("start", "file_kind");

  g.add(
    "transcribe",
    2,
    0.5,
    llm(
      "文字起こし",
      // 考える深さはLow。書き始める前に、声と名前の対応を決めさせるため
      gemini(WRITE_MODEL, { thinking_level: "Low" }),
      prompt("transcribe.md"),
      "{{#start.meeting_file#}}\n\n参加者の候補（メンバー表）：\n{{#start.members#}}\n\n用語・参加者のメモ（固有名詞はこの書き方にそろえる）：\n{{#start.glossary#}}",
    ),
  );
  g.link("file_kind", "transcribe", "audio");

  // 書き起こしの「話者A」などを名前にそろえる。Geminiは音声を書き起こすとき、名乗った人でも記号で書くことが多いため、
  // 書き起こした文章から「話者A＝遠藤」の対応を判断させ、行の先頭の記号だけをコードで置き換える（発言の中身は変えない）。
  // 判断に失敗しても、記号のまま続ける
  g.add(
    "speaker_names",
    3,
    0,
    withFallback(
      structuredLlm(
        "話者名を判断する",
        gemini(WRITE_MODEL, { thinking_level: "Low" }),
        prompt("speakers.md"),
        "メンバー表（社内の人）：\n{{#start.members#}}\n\n用語・参加者のメモ：\n{{#start.glossary#}}\n\n書き起こし：\n{{#transcribe.text#}}",
        schema.object({
          speakers: {
            type: "array",
            description: "記号で書かれた話者ごとの名前",
            items: schema.object({
              label: schema.string("書き起こしでの記号（例：話者A）"),
              name: schema.string("その話者の苗字。判断できなければ空文字"),
              evidence: schema.string("判断の手がかりになった発言"),
            }),
          },
        }),
      ),
      { speakers: [] },
    ),
  );
  g.add(
    "apply_speakers",
    4,
    0,
    codeNode(
      "話者名をそろえる",
      "apply_speakers.js",
      {
        raw_text: ["transcribe", "text"],
        speakers: ["speaker_names", "structured_output", "speakers"],
      },
      { speakers: "array[object]", replaced_lines: "number" },
    ),
  );
  g.chain("transcribe", "speaker_names", "apply_speakers");

  // vttは文書抽出を使わない（Zoomの形式を読み違えることがあるため）。ファイルのURLから読む
  g.add(
    "vtt_fetch",
    2,
    2,
    httpGet("vttを読み込む", "{{#start.meeting_file.url#}}"),
  );
  g.add(
    "vtt_clean",
    3,
    2,
    codeNode(
      "vttの時刻の行を取り除く",
      "vtt_clean.js",
      { body: ["vtt_fetch", "body"] },
      { cue_count: "number" },
    ),
  );
  g.link("file_kind", "vtt_fetch", "vtt");
  g.link("vtt_fetch", "vtt_clean");

  g.add("extract", 2, 3.5, docExtractor("テキスト抽出", FILE));
  g.link("file_kind", "extract", "false");

  g.add(
    "merge",
    5,
    2,
    aggregator("本文をまとめる", [
      ["apply_speakers", "text"],
      ["vtt_clean", "text"],
      ["extract", "text"],
    ]),
  );
  g.link("apply_speakers", "merge");
  g.link("vtt_clean", "merge");
  g.link("extract", "merge");

  // 2. 本文を整え、読み取れたかを見る
  g.add(
    "prepare",
    6,
    2,
    codeNode(
      "本文を整える",
      "prepare.js",
      {
        text: ["merge", "output"],
        members: ["start", "members"],
        meeting_date: ["start", "meeting_date"],
        glossary: ["start", "glossary"],
      },
      { char_count: "number" },
    ),
  );
  g.add(
    "readable",
    7,
    2,
    ifElse("読み取れたか", [
      [
        "ok",
        [{ selector: ["prepare", "status"], operator: "is", value: "ok" }],
      ],
    ]),
  );
  g.chain("merge", "prepare", "readable");

  g.add(
    "end_unreadable",
    8,
    3.5,
    // 出力の名前は、もう1つの終了ノードと重ねない（Difyのチェックリストで「出力変数の重複」になるため）
    end("終了：読み取れなかった", [
      ["read_status", ["prepare", "status"]],
      ["read_char_count", ["prepare", "char_count"]],
    ]),
  );
  g.link("readable", "end_unreadable", "false");

  // 3. 会議の種類を判定し、テンプレートを選ぶ。判定に失敗しても「その他」で続ける
  g.add(
    "classify",
    8,
    1.5,
    withFallback(
      structuredLlm(
        "会議の種類を判定",
        gemini(CLASSIFY_MODEL),
        prompt("classify.md"),
        "メンバー表（社内の人）：\n{{#prepare.members_text#}}\n\n会議の記録（冒頭）：\n{{#prepare.head#}}",
        schema.object({
          meeting_type: schema.string("会議の種類", meetingTypeSchema.options),
          reason: schema.string("選んだ理由（1文）"),
        }),
      ),
      { meeting_type: "その他", reason: "判定に失敗したため" },
    ),
  );
  g.link("readable", "classify", "ok");
  g.add(
    "pick_template",
    9,
    1.5,
    codeNode("テンプレートを選ぶ", "pick_template.js", {
      classified_type: ["classify", "structured_output", "meeting_type"],
    }),
  );
  g.link("classify", "pick_template");

  // 4. 議事録とToDoを同時に作る（考える深さはLow。最後に決まった内容や日付を拾うため）
  g.add(
    "minutes",
    10,
    0.75,
    structuredLlm(
      "議事録を作成",
      gemini(WRITE_MODEL, { thinking_level: "Low" }),
      prompt("minutes.md"),
      `${CONTEXT}\n\nテンプレート：\n{{#pick_template.template#}}\n\n会議の記録：\n{{#prepare.transcript#}}`,
      MINUTES_SCHEMA,
    ),
  );
  g.add(
    "todos",
    10,
    2.5,
    structuredLlm(
      "ToDoを抽出",
      gemini(WRITE_MODEL, { thinking_level: "Low" }),
      prompt("todos.md"),
      `${CONTEXT}\n\n会議の記録：\n{{#prepare.transcript#}}`,
      TODOS_SCHEMA,
    ),
  );
  g.link("pick_template", "minutes");
  g.link("pick_template", "todos");

  // 5. まとめて返す
  g.add(
    "assemble",
    11,
    1.5,
    codeNode(
      "議事録をまとめる",
      "assemble.js",
      {
        minutes_result: ["minutes", "structured_output"],
        todo_result: ["todos", "structured_output"],
        chosen_type: ["pick_template", "meeting_type"],
        reference_date: ["prepare", "reference_date"],
        members: ["start", "members"],
      },
      {
        minutes_result: "object",
        todo_result: "object",
        todos: "array[object]",
        participants: "array[string]",
        decisions: "array[string]",
        unresolved: "array[string]",
        needs_review: "array[string]",
      },
    ),
  );
  g.link("minutes", "assemble");
  g.link("todos", "assemble");

  g.add(
    "end",
    12,
    1.5,
    end("終了：議事録とToDo", [
      ["status", ["assemble", "status"]],
      ["minutes_markdown", ["assemble", "minutes_markdown"]],
      ["title", ["assemble", "title"]],
      ["held_at", ["assemble", "held_at"]],
      ["meeting_type", ["assemble", "meeting_type"]],
      ["meeting_type_reason", ["classify", "structured_output", "reason"]],
      ["participants", ["assemble", "participants"]],
      ["decisions", ["assemble", "decisions"]],
      ["decisions_summary", ["assemble", "decisions_summary"]],
      ["unresolved", ["assemble", "unresolved"]],
      ["body", ["assemble", "body"]],
      ["todos", ["assemble", "todos"]],
      ["needs_review", ["assemble", "needs_review"]],
      ["reference_date", ["prepare", "reference_date"]],
      ["transcript", ["prepare", "transcript"]],
    ]),
  );
  g.link("assemble", "end");

  return workflowDsl(
    {
      name: APP_NAME,
      description:
        "会議の音声や文字起こしのファイルから、議事録とToDoを作る（ポートフォリオ用の作成例）",
      icon: "📝",
    },
    g,
  );
}
