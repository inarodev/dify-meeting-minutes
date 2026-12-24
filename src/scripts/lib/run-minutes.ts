// ファイルを1つDifyの本番のワークフローに流し、結果を受け取る（評価スクリプトで使う）
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import type { DifyConfig } from "@/config/env";
import { fileInput, runWorkflow, uploadFile } from "@/lib/dify";
import { z } from "zod";
import { workflowOutputSchema, workflowResultSchema } from "@/schemas/minutes";

// 評価の結果（results.json）に保存し、採点し直すときに読み込む
export const runInfoSchema = z.object({
  result: workflowResultSchema,
  status: z.string(),
  seconds: z.number(),
  totalTokens: z.number(),
  // ノードごとの所要時間（秒）。再試行が入ったノードは、その回数も
  nodes: z.array(
    z.object({ title: z.string(), seconds: z.number(), status: z.string() }),
  ),
  retries: z.array(z.string()),
});

export type RunInfo = z.infer<typeof runInfoSchema>;

type Inputs = { members: string; meetingDate: string; glossary?: string };

export async function runMinutes(
  cfg: DifyConfig,
  path: string,
  inputs: Inputs,
  user: string,
): Promise<RunInfo> {
  const name = basename(path);
  const started = Date.now();
  const uploaded = await uploadFile(
    cfg,
    new Blob([readFileSync(path)]),
    name,
    user,
  );
  const nodes: RunInfo["nodes"] = [];
  const retries: string[] = [];
  let finished: Record<string, unknown> | undefined;
  const workflowInputs = {
    meeting_file: fileInput(uploaded, name),
    members: inputs.members,
    meeting_date: inputs.meetingDate,
    glossary: inputs.glossary ?? "",
  };
  for await (const ev of runWorkflow(cfg, workflowInputs, user)) {
    const d = ev.data ?? {};
    if (ev.event === "node_retry")
      retries.push(`${d.title}：${String(d.error ?? "").slice(0, 120)}`);
    if (ev.event === "node_finished") {
      nodes.push({
        title: String(d.title),
        seconds: Number(d.elapsed_time ?? 0),
        status: String(d.status),
      });
    }
    if (ev.event === "workflow_finished") finished = d;
    if (ev.event === "error")
      throw new Error(`Difyのエラー：${ev.code} ${ev.message}`);
  }
  if (!finished) throw new Error("workflow_finishedが届きませんでした");
  // 再試行が入った実行はpartial-succeededになる。どちらも成功として扱う
  if (
    finished.status !== "succeeded" &&
    finished.status !== "partial-succeeded"
  ) {
    throw new Error(
      `ワークフローが失敗しました（${finished.status}）：${finished.error ?? ""}`,
    );
  }
  const parsed = workflowOutputSchema.safeParse(finished.outputs);
  if (!parsed.success) {
    throw new Error(
      `結果の形が想定と違います：${parsed.error.message}\n${JSON.stringify(finished.outputs).slice(0, 500)}`,
    );
  }
  return {
    result: parsed.data,
    status: String(finished.status),
    seconds: (Date.now() - started) / 1000,
    totalTokens: Number(finished.total_tokens ?? 0),
    nodes,
    retries,
  };
}
