// 進み具合の表示。Difyのノードを、画面に出す段階にまとめる
import type { FileKind } from "@/lib/file-formats";
import type { StageKey } from "@/schemas/minutes";

export type Stage = { key: StageKey; label: string };

/** ファイルの種類ごとの段階（音声だけ「話者の名前をそろえる」がある） */
export function stagesFor(kind: FileKind): Stage[] {
  const isAudio = kind === "audio";
  return [
    { key: "upload", label: "ファイルを送る" },
    { key: "read", label: isAudio ? "音声を文字に起こす" : "文字を取り出す" },
    ...(isAudio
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

export type StepState = "done" | "current" | "todo";

/** 手順の何番目かと、いまの番号から、済み・いま・まだのどれかを返す */
export function stepStateOf(index: number, current: number): StepState {
  if (index < current) return "done";
  if (index === current) return "current";
  return "todo";
}
