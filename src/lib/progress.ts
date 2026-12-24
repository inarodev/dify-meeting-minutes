// 進み具合の表示。Difyのノードを、画面に出す段階にまとめる
import type { FileKind } from "@/lib/file-formats";
import { type StageKey, stageKeySchema } from "@/schemas/minutes-stream";

export type Stage = { key: StageKey; label: string };

const STAGE_LABELS: Record<StageKey, string> = {
  upload: "ファイルを送る",
  read: "音声を文字に起こす",
  speakers: "話者の名前をそろえる",
  classify: "会議の種類を判定する",
  write: "議事録とToDoを作る",
  finish: "まとめる",
};

/** ファイルの種類ごとの段階。話者の名前をそろえるのは音声だけ */
export function stagesFor(kind: FileKind): Stage[] {
  const isAudio = kind === "audio";
  return stageKeySchema.options
    .filter((key) => isAudio || key !== "speakers")
    .map((key) => ({
      key,
      label: key === "read" && !isAudio ? "文字を取り出す" : STAGE_LABELS[key],
    }));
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
