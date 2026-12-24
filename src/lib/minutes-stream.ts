// 会議のファイルをDifyのワークフローに流し、進み具合と結果を1行に1つのJSONで返す。
// DifyのAPIキーはサーバー側だけで使い、ブラウザには出さない
import "server-only";
import type { DifyConfig } from "@/config/env";
import data from "@/data/members.json";
import { fileInput, runWorkflow, uploadFile } from "@/lib/dify";
import { membersForDify } from "@/lib/members";
import { stageOfNode } from "@/lib/progress";
import { errorMessage } from "@/lib/utils";
import type { Member } from "@/schemas/members";
import { workflowOutputSchema } from "@/schemas/minutes";
import { type ProgressEvent } from "@/schemas/minutes-stream";

// Difyのログで、この画面からの実行を見分けるための名前
const DIFY_USER = "meeting-minutes-web";
// 自社名は毎回同じなので、用語・参加者のメモに自動で足す（書き起こしで社名を聞き違えないため）
const OWN_COMPANY = `自社：${data.company.replace(/（.*?）/g, "")}`;
const GLOSSARY_MAX = 1000;

type Input = {
  file: File;
  meetingDate: string;
  glossary: string;
  members: Member[];
};

export function streamMinutes(
  cfg: DifyConfig,
  input: Input,
  signal: AbortSignal,
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: ProgressEvent) =>
        controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      const started = Date.now();
      try {
        send({ type: "stage", stage: "upload" });
        const { file } = input;
        const uploaded = await uploadFile(cfg, file, file.name, DIFY_USER);
        const inputs = {
          meeting_file: fileInput(uploaded, file.name),
          members: membersForDify(input.members),
          meeting_date: input.meetingDate,
          glossary: [OWN_COMPANY, input.glossary.trim()]
            .filter(Boolean)
            .join("\n")
            .slice(0, GLOSSARY_MAX),
        };
        let outputs: unknown;
        for await (const ev of runWorkflow(cfg, inputs, DIFY_USER, signal)) {
          const d = ev.data ?? {};
          const stage = stageOfNode(String(d.node_id ?? ""));
          if (ev.event === "node_started" && stage) {
            send({ type: "stage", stage });
          }
          if (ev.event === "node_retry" && stage) {
            send({
              type: "retry",
              stage,
              message: "AIが混み合っているため、やり直しています",
            });
          }
          if (ev.event === "error") {
            throw new Error(`Difyのエラー：${ev.message ?? ev.code ?? "不明"}`);
          }
          if (ev.event !== "workflow_finished") continue;
          // 再試行が入った実行はpartial-succeededになる。どちらも成功として扱う
          if (d.status !== "succeeded" && d.status !== "partial-succeeded") {
            throw new Error(
              `議事録を作れませんでした（${String(d.error ?? d.status)}）`,
            );
          }
          outputs = d.outputs;
        }
        if (outputs === undefined) {
          throw new Error("Difyから結果が届きませんでした");
        }
        const parsed = workflowOutputSchema.safeParse(outputs);
        if (!parsed.success) throw new Error("Difyの結果の形が想定と違います");
        send({
          type: "result",
          result: parsed.data,
          seconds: Math.round((Date.now() - started) / 1000),
        });
      } catch (error) {
        // 画面を閉じた・中止したときは、送り先がないので何もしない
        if (!signal.aborted)
          send({ type: "error", message: errorMessage(error) });
      } finally {
        try {
          controller.close();
        } catch {
          // 中止で閉じられていれば何もしない
        }
      }
    },
  });
}
