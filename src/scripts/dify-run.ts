// ファイルをDifyのワークフローに流し、ノードごとの進み具合と結果を表示する。
// 実行：npm run dify:run -- testdata/out/00-probe/audio.mp3 testdata/out/00-probe/zoom.vtt
// 結果のJSONはreports/dify-run/に保存する（コミットしない）
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { z } from "zod";
import { difyConfigFromEnv } from "@/config/env";
import { fileInput, runWorkflow, uploadFile } from "@/lib/dify";
import { errorMessage } from "@/lib/utils";

const causeSchema = z.object({
  code: z.string().optional(),
  message: z.string().optional(),
});

const REPORT_DIR = join(import.meta.dirname, "../../reports/dify-run");
const USER = "dify-run-script";

/** 長い文字列は先頭だけ表示する */
function preview(value: unknown, max = 400): string {
  const text =
    typeof value === "string" ? value : JSON.stringify(value, null, 2);
  return text.length > max
    ? `${text.slice(0, max)}…（全${text.length}文字）`
    : text;
}

async function runOne(path: string) {
  const cfg = difyConfigFromEnv();
  const name = basename(path);
  const label = path.split("/").slice(-2).join("/");
  console.log(`\n=== ${label}`);
  const started = Date.now();
  const uploaded = await uploadFile(
    cfg,
    new Blob([readFileSync(path)]),
    name,
    USER,
  );
  console.log(
    `アップロード：${uploaded.id}（${uploaded.mime_type}、${uploaded.size}バイト）`,
  );

  let finished: Record<string, unknown> | undefined;
  const nodes: Record<string, unknown>[] = [];
  for await (const ev of runWorkflow(
    cfg,
    { meeting_file: fileInput(uploaded, name) },
    USER,
  )) {
    const d = ev.data ?? {};
    if (ev.event === "node_started") console.log(`  開始：${d.title}`);
    if (ev.event === "node_retry")
      console.log(`  再試行：${d.title}（${d.error}）`);
    if (ev.event === "node_finished") {
      nodes.push(d);
      const sec = Number(d.elapsed_time ?? 0).toFixed(1);
      console.log(
        `  ${d.status === "succeeded" ? "完了" : `失敗（${d.status}）`}：${d.title}（${sec}秒）${d.error ? ` ${d.error}` : ""}`,
      );
    }
    if (ev.event === "workflow_finished") finished = d;
    if (ev.event === "error")
      throw new Error(`Difyのエラー：${ev.code} ${ev.message}`);
  }
  if (!finished) throw new Error("workflow_finishedが届きませんでした");

  console.log(
    `結果：${finished.status}（${((Date.now() - started) / 1000).toFixed(1)}秒、${finished.total_tokens ?? "?"}トークン）`,
  );
  if (finished.error) console.log(`エラー：${finished.error}`);
  const outputs = z.record(z.string(), z.unknown()).safeParse(finished.outputs);
  for (const [key, value] of Object.entries(outputs.data ?? {})) {
    if (value !== null) console.log(`- ${key}：${preview(value)}`);
  }

  mkdirSync(REPORT_DIR, { recursive: true });
  const file = join(REPORT_DIR, `${label.replace(/[/.]/g, "_")}.json`);
  writeFileSync(
    file,
    JSON.stringify({ file: label, finished, nodes }, null, 2),
  );
}

const paths = process.argv.slice(2);
if (!paths.length) {
  console.error(
    "ファイルを指定してください（例：npm run dify:run -- testdata/out/00-probe/audio.mp3）",
  );
  process.exit(1);
}
for (const path of paths) {
  try {
    await runOne(path);
  } catch (error) {
    // fetchの失敗は、理由（ECONNRESETなど）がcauseに入る
    const cause = causeSchema.safeParse(
      error instanceof Error ? error.cause : undefined,
    ).data;
    console.error(
      `失敗：${path}\n${errorMessage(error)}${cause ? `（${cause.code ?? cause.message}）` : ""}`,
    );
    process.exitCode = 1;
  }
}
