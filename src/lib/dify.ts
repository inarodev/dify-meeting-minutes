// DifyのワークフローのAPIを呼ぶ（サーバー側だけで使う。APIキーをブラウザに出さないため）
// 流れ：ファイルをアップロード（/files/upload）→ そのIDを入力に入れてワークフローを実行（/workflows/run）
import { formatOf } from "@/lib/file-formats";

export type DifyConfig = { baseUrl: string; apiKey: string };

export function difyConfigFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): DifyConfig {
  const apiKey = env.DIFY_API_KEY;
  if (!apiKey)
    throw new Error("DIFY_API_KEYが設定されていません（.env.local）");
  return {
    baseUrl: (env.DIFY_API_BASE_URL || "https://api.dify.ai/v1").replace(
      /\/$/,
      "",
    ),
    apiKey,
  };
}

export class DifyError extends Error {
  // Node.jsでそのまま動かせるよう、コンストラクターの引数でプロパティを作る書き方は使わない
  readonly status: number;
  readonly code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function check(res: Response): Promise<Response> {
  if (res.ok) return res;
  const body = await res.text();
  let code: string | undefined;
  let message = body;
  try {
    const json = JSON.parse(body) as { code?: string; message?: string };
    code = json.code;
    message = json.message ?? body;
  } catch {
    // JSONでなければ本文をそのまま使う
  }
  throw new DifyError(
    `Difyのエラー（${res.status}${code ? ` ${code}` : ""}）：${message}`,
    res.status,
    code,
  );
}

export type UploadedFile = {
  id: string;
  name: string;
  size: number;
  extension: string;
  mime_type: string;
};

/** ファイルをDifyにアップロードする。userは利用者を区別する文字列（ログで見分けるのに使う） */
export async function uploadFile(
  cfg: DifyConfig,
  data: Blob,
  fileName: string,
  user: string,
): Promise<UploadedFile> {
  const format = formatOf(fileName);
  if (!format) throw new Error(`対応していない形式です：${fileName}`);
  const form = new FormData();
  // MIMEタイプは拡張子から決める（ブラウザが付けるものは環境によって空やapplication/octet-streamになるため）
  form.append("file", new Blob([data], { type: format.mime }), fileName);
  form.append("user", user);
  const res = await check(
    await fetch(`${cfg.baseUrl}/files/upload`, {
      method: "POST",
      headers: { Authorization: `Bearer ${cfg.apiKey}` },
      body: form,
    }),
  );
  return (await res.json()) as UploadedFile;
}

/** ワークフローの入力に入れるファイル（アップロード済みのもの） */
export function fileInput(uploaded: UploadedFile, fileName: string) {
  const format = formatOf(fileName);
  if (!format) throw new Error(`対応していない形式です：${fileName}`);
  return {
    type: format.kind,
    transfer_method: "local_file",
    upload_file_id: uploaded.id,
  };
}

/** ストリーミングで届くイベント。eventはworkflow_started・node_started・node_finished・workflow_finishedなど */
export type WorkflowEvent = {
  event: string;
  task_id?: string;
  workflow_run_id?: string;
  data?: Record<string, unknown>;
  // event: "error"のとき
  status?: number;
  code?: string;
  message?: string;
};

/**
 * Server-Sent Events（data: {...}の行と空行のくり返し）を、イベントのオブジェクトに分ける。
 * 届く単位は行の途中で切れることがあるので、空行までためてから読む
 */
export async function* parseSse(
  stream: ReadableStream<Uint8Array>,
): AsyncGenerator<WorkflowEvent> {
  const decoder = new TextDecoder();
  const reader = stream.getReader();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let at: number;
    while ((at = buffer.search(/\r?\n\r?\n/)) !== -1) {
      const block = buffer.slice(0, at);
      buffer = buffer.slice(at).replace(/^\r?\n\r?\n/, "");
      const data = block
        .split(/\r?\n/)
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5).trimStart())
        .join("\n");
      if (data) yield JSON.parse(data) as WorkflowEvent;
    }
  }
}

/** ワークフローをストリーミングで実行し、イベントを1つずつ返す */
export async function* runWorkflow(
  cfg: DifyConfig,
  inputs: Record<string, unknown>,
  user: string,
  signal?: AbortSignal,
): AsyncGenerator<WorkflowEvent> {
  const res = await check(
    await fetch(`${cfg.baseUrl}/workflows/run`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ inputs, response_mode: "streaming", user }),
      signal,
    }),
  );
  if (!res.body) throw new Error("Difyから応答の本文が返りませんでした");
  yield* parseSse(res.body);
}
