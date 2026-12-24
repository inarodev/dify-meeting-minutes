// 進み具合の表示。Difyのノードを、画面に出す段階にまとめる
import type { FileKind } from "@/lib/file-formats";

export type StageKey =
  "upload" | "read" | "speakers" | "classify" | "write" | "finish";

export type Stage = { key: StageKey; label: string };

/** ファイルの種類ごとの段階（音声だけ「話者の名前をそろえる」がある） */
export function stagesFor(kind: FileKind): Stage[] {
  return [
    { key: "upload", label: "ファイルを送る" },
    {
      key: "read",
      label: kind === "audio" ? "音声を文字に起こす" : "文字を取り出す",
    },
    ...(kind === "audio"
      ? [{ key: "speakers" as const, label: "話者の名前をそろえる" }]
      : []),
    { key: "classify", label: "会議の種類を判定する" },
    { key: "write", label: "議事録とToDoを作る" },
    { key: "finish", label: "まとめる" },
  ];
}

// ノードのID（src/dify/workflow.tsで付けたもの）→ 段階
const NODE_STAGE: Record<string, StageKey> = {
  start: "read",
  file_kind: "read",
  transcribe: "read",
  vtt_fetch: "read",
  vtt_clean: "read",
  extract: "read",
  merge: "read",
  prepare: "read",
  readable: "read",
  speaker_names: "speakers",
  apply_speakers: "speakers",
  classify: "classify",
  pick_template: "write",
  minutes: "write",
  todos: "write",
  assemble: "finish",
  end: "finish",
  end_unreadable: "finish",
};

export function stageOfNode(nodeId: string): StageKey | undefined {
  return NODE_STAGE[nodeId];
}

/** 画面とRoute Handlerのあいだで送るイベント（1行に1つのJSON） */
export type ProgressEvent =
  | { type: "stage"; stage: StageKey }
  | { type: "retry"; stage: StageKey; message: string }
  | { type: "result"; result: unknown; seconds: number }
  | { type: "error"; message: string };
