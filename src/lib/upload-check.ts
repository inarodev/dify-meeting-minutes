// 画面で選んだファイルのチェック（形式とサイズ）。画面とRoute Handlerの両方で使う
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

/** 問題があればその説明を、なければnullを返す */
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

// 日付の入力の範囲（年の欄に「11」と入れて0011年になるような誤りを防ぐ）
export const DATE_MIN = "2000-01-01";
export const DATE_MAX = "2099-12-31";

/** YYYY-MM-DDで、範囲内の実在する日付ならtrue */
export function validDate(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text) || text < DATE_MIN || text > DATE_MAX)
    return false;
  const d = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === text;
}
