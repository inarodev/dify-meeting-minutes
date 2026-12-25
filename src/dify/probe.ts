// 動作確認用のワークフロー（dify/probe.yml）。本番のDSLを作る前に、Difyクラウドで次のことを確かめる
//   1. 音声のファイルを、LLMノード（Gemini 3.5 Flash-Lite）にそのまま渡して書き起こせるか（mp3・m4a・wav）
//   2. vttのファイルを、HTTPリクエストでファイルのURLから読めるか（文書抽出はZoomの形式を読み違えるため）
//   3. 文書抽出で、txt・md・docx・pdfの文字を取り出せるか
//   4. IF/ELSEで、ファイルの種類（type）と拡張子（extension）を見て分けられるか
import { FILE_KINDS } from "@/lib/file-formats";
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
  start,
} from "@/dify/nodes";

const FILE = ["start", "meeting_file"];

export function buildProbe() {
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
    ]),
  );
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

  // 1. 音声 → Geminiで書き起こす
  g.add(
    "transcribe",
    2,
    0,
    llm(
      "文字起こし",
      gemini("gemini-3.5-flash-lite"),
      prompt("transcribe.md"),
      "{{#start.meeting_file#}}",
    ),
  );
  g.link("file_kind", "transcribe", "audio");

  // 2. vtt → URLから読む（と、比べるために文書抽出でも読む）
  g.add(
    "vtt_fetch",
    2,
    1.5,
    httpGet("vttを読み込む", "{{#start.meeting_file.url#}}"),
  );
  g.add(
    "vtt_clean",
    3,
    1.5,
    codeNode(
      "vttの時刻の行を取り除く",
      "vtt_clean.js",
      { body: ["vtt_fetch", "body"] },
      { cue_count: "number" },
    ),
  );
  g.add("vtt_extract", 2, 3, docExtractor("文書抽出（vttの比較用）", FILE));
  g.link("file_kind", "vtt_fetch", "vtt");
  g.link("file_kind", "vtt_extract", "vtt");
  g.link("vtt_fetch", "vtt_clean");

  // 3. そのほかの文書 → 文書抽出
  g.add("extract", 2, 4.5, docExtractor("文書抽出", FILE));
  g.link("file_kind", "extract", "false");

  // どの分岐の結果も1つにまとめて返す（集約ノードの動きも確かめる）
  g.add(
    "merge",
    4,
    2,
    aggregator("本文をまとめる", [
      ["transcribe", "text"],
      ["vtt_clean", "text"],
      ["extract", "text"],
    ]),
  );
  g.link("transcribe", "merge");
  g.link("vtt_clean", "merge");
  g.link("extract", "merge");

  g.add(
    "end",
    5,
    2,
    end("結果", [
      ["text", ["merge", "output"]],
      ["file", FILE],
      ["file_type", [...FILE, "type"]],
      ["file_extension", [...FILE, "extension"]],
      ["vtt_status_code", ["vtt_fetch", "status_code"]],
      ["vtt_cue_count", ["vtt_clean", "cue_count"]],
      ["vtt_extract_text", ["vtt_extract", "text"]],
    ]),
  );
  g.link("merge", "end");
  g.link("vtt_extract", "end");

  return workflowDsl(
    {
      name: "議事録・タスク自動化",
      description:
        "会議のファイルから議事録とToDoを作る（ポートフォリオ用の作成例）。いまは動作確認用のワークフロー",
      icon: "📝",
    },
    g,
  );
}
