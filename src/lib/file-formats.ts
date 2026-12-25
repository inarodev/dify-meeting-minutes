// 受け付けるファイルの形式。画面の説明とチェック、Difyへのアップロード（種類とMIMEタイプ）で使う

/** Difyのファイルの種類。DSLの開始ノードで受け付ける種類にもなる */
export const FILE_KINDS = ["audio", "document"] as const;
export type FileKind = (typeof FILE_KINDS)[number];

type FormatGroup = {
  /** 画面で見せる名前 */
  label: string;
  kind: FileKind;
  /** 対応形式の説明に添える注意 */
  note?: string;
  /** 拡張子（小文字、ドットなし）とMIMEタイプ */
  mimes: Record<string, string>;
};

type Format = { kind: FileKind; label: string; mime: string };

export const FORMAT_GROUPS: FormatGroup[] = [
  {
    label: "音声",
    kind: "audio",
    mimes: { mp3: "audio/mpeg", m4a: "audio/mp4", wav: "audio/wav" },
  },
  {
    label: "テキスト",
    kind: "document",
    mimes: { txt: "text/plain", md: "text/markdown" },
  },
  {
    label: "Word",
    kind: "document",
    mimes: {
      docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    },
  },
  {
    label: "PDF",
    kind: "document",
    note: "文字を選択できるもの",
    mimes: { pdf: "application/pdf" },
  },
  {
    label: "字幕",
    kind: "document",
    note: "ZoomやTeamsの文字起こし",
    mimes: { vtt: "text/vtt" },
  },
];

export function extensionsOf(group: FormatGroup): string[] {
  return Object.keys(group.mimes);
}

/** ファイル名の拡張子（小文字、ドットなし）。ないときは空文字 */
export function extensionOf(fileName: string): string {
  const dot = fileName.lastIndexOf(".");
  return dot === -1 ? "" : fileName.slice(dot + 1).toLowerCase();
}

export function formatOf(fileName: string): Format | undefined {
  const ext = extensionOf(fileName);
  for (const { kind, label, mimes } of FORMAT_GROUPS) {
    // 「constructor」などの拡張子で、Objectの元からある値を拾わないよう、自分の項目だけを見る
    if (Object.hasOwn(mimes, ext)) return { kind, label, mime: mimes[ext] };
  }
  return undefined;
}
