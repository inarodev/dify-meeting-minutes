import { FORMATS, formatOf } from "@/lib/file-formats";

// Difyクラウドのアップロードの上限（音声50MB、文書15MB）
export const MAX_BYTES = {
  audio: 50 * 1024 * 1024,
  document: 15 * 1024 * 1024,
} as const;

export const ACCEPT = Object.keys(FORMATS)
  .map((ext) => `.${ext}`)
  .join(",");

function mb(bytes: number): string {
  return `${Math.round(bytes / 1024 / 1024)}MB`;
}

/** 問題があればその説明を、なければnullを返す。画面とRoute Handlerの両方で使う */
export function checkUpload(fileName: string, size: number): string | null {
  const format = formatOf(fileName);
  if (!format) {
    return `この形式は読み込めません。音声（mp3・m4a・wav）、テキスト（txt・md）、Word（docx）、PDF、字幕（vtt）のファイルを選んでください`;
  }
  if (size === 0) return "ファイルが空です";
  const max = MAX_BYTES[format.kind];
  if (size > max) {
    return `${format.label}のファイルは${mb(max)}までです（このファイルは${(size / 1024 / 1024).toFixed(1)}MB）`;
  }
  return null;
}
