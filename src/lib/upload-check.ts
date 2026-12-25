import {
  extensionsOf,
  type FileKind,
  FORMAT_GROUPS,
  formatOf,
} from "@/lib/file-formats";

// Difyクラウドのアップロードの上限（音声50MB、文書15MB）
export const MAX_BYTES = {
  audio: 50 * 1024 * 1024,
  document: 15 * 1024 * 1024,
} as const satisfies Record<FileKind, number>;

export const ACCEPT = FORMAT_GROUPS.flatMap(extensionsOf)
  .map((ext) => `.${ext}`)
  .join(",");

/** 対応形式を全部並べた文（「音声（mp3・m4a・wav）、テキスト（txt・md）、…」） */
const FORMAT_LIST = FORMAT_GROUPS.map((g) => {
  const exts = extensionsOf(g);
  // 「PDF（pdf）」のように、名前と拡張子が同じときは括弧を付けない
  return exts.join() === g.label.toLowerCase()
    ? g.label
    : `${g.label}（${exts.join("・")}）`;
}).join("、");

export function mb(bytes: number): string {
  return `${Math.round(bytes / 1024 / 1024)}MB`;
}

/** 問題があればその説明を、なければnullを返す。画面とRoute Handlerの両方で使う */
export function checkUpload(fileName: string, size: number): string | null {
  const format = formatOf(fileName);
  if (!format) {
    return `この形式は読み込めません。${FORMAT_LIST}のファイルを選んでください`;
  }
  if (size === 0) return "ファイルが空です";
  const max = MAX_BYTES[format.kind];
  if (size > max) {
    return `${format.label}のファイルは${mb(max)}までです（このファイルは${(size / 1024 / 1024).toFixed(1)}MB）`;
  }
  return null;
}
