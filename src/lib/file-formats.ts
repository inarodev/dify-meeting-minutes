// 受け付けるファイルの形式。画面のチェック、Difyへのアップロード（種類とMIMEタイプ）で使う
export type FileKind = "audio" | "document";

type Format = { kind: FileKind; mime: string; label: string };

export const FORMATS: Record<string, Format> = {
  mp3: { kind: "audio", mime: "audio/mpeg", label: "音声" },
  m4a: { kind: "audio", mime: "audio/mp4", label: "音声" },
  wav: { kind: "audio", mime: "audio/wav", label: "音声" },
  txt: { kind: "document", mime: "text/plain", label: "テキスト" },
  md: { kind: "document", mime: "text/markdown", label: "テキスト" },
  docx: {
    kind: "document",
    mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    label: "Word",
  },
  pdf: { kind: "document", mime: "application/pdf", label: "PDF" },
  vtt: { kind: "document", mime: "text/vtt", label: "字幕（Zoom・Teams）" },
};

/** ファイル名の拡張子（小文字、ドットなし）。ないときは空文字 */
export function extensionOf(fileName: string): string {
  const dot = fileName.lastIndexOf(".");
  return dot === -1 ? "" : fileName.slice(dot + 1).toLowerCase();
}

export function formatOf(fileName: string): Format | undefined {
  return FORMATS[extensionOf(fileName)];
}
