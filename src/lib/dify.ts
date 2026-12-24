// サーバー側だけで使う（APIキーをブラウザに出さないため）。
// 流れ：ファイルをアップロード（/files/upload）→ そのIDを入力に入れてワークフローを実行（/workflows/run）
import "server-only";
import type { DifyConfig } from "@/config/env";
import { formatOf } from "@/lib/file-formats";
import {
  difyErrorSchema,
  type UploadedFile,
  uploadedFileSchema,
  type WorkflowEvent,
  workflowEventSchema,
} from "@/schemas/dify";

async function check(res: Response): Promise<Response> {
  if (res.ok) return res;
  const body = await res.text();
  const json = difyErrorSchema.safeParse(parseJson(body));
  const code = json.data?.code;
  const message = json.data?.message ?? body;
  throw new Error(
    `Difyのエラー（${res.status}${code ? ` ${code}` : ""}）：${message}`,
  );
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** userは利用者を区別する文字列（Difyのログで見分けるのに使う） */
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
  const parsed = uploadedFileSchema.safeParse(await res.json());
  if (!parsed.success) {
    throw new Error("Difyのアップロードの応答の形が想定と違います");
  }
  return parsed.data;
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

/**
 * Server-Sent Events（data: {...}の行と空行のくり返し）を、イベントに分ける。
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
      if (!data) continue;
      const parsed = workflowEventSchema.safeParse(parseJson(data));
      if (!parsed.success) {
        throw new Error(
          `Difyのイベントの形が想定と違います：${data.slice(0, 200)}`,
        );
      }
      yield parsed.data;
    }
  }
}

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
