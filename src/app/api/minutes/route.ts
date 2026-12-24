// 会議のファイルを受け取ってDifyのワークフローに流し、進み具合と結果を1行に1つのJSONで返す。
// DifyのAPIキーはここ（サーバー側）だけで使い、ブラウザには出さない
import data from "@/data/members.json";
import {
  difyConfigFromEnv,
  fileInput,
  runWorkflow,
  uploadFile,
} from "@/lib/dify";
import { loadMembers } from "@/lib/member-source";
import { membersForDify } from "@/lib/members";
import { workflowResultSchema } from "@/lib/minutes-result";
import { type ProgressEvent, stageOfNode } from "@/lib/progress";
import { checkUpload, validDate } from "@/lib/upload-check";

// Difyのログで、この画面からの実行を見分けるための名前
const DIFY_USER = "meeting-minutes-web";
// 自社名は毎回同じなので、用語・参加者のメモに自動で足す（書き起こしで社名を聞き違えないため）
const OWN_COMPANY = `自社：${data.company.replace(/（.*?）/g, "")}`;

function badRequest(message: string) {
  return Response.json({ error: message }, { status: 400 });
}

export async function POST(request: Request) {
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return badRequest("ファイルが届いていません");
  const problem = checkUpload(file.name, file.size);
  if (problem) return badRequest(problem);
  const meetingDate = String(form.get("meeting_date") ?? "");
  const glossary = [OWN_COMPANY, String(form.get("glossary") ?? "").trim()]
    .filter(Boolean)
    .join("\n")
    .slice(0, 1000);
  if (meetingDate && !validDate(meetingDate))
    return badRequest(
      "会議の日付が正しくありません（2000年〜2099年の日付を入れてください）",
    );

  let cfg;
  try {
    cfg = difyConfigFromEnv();
  } catch (error) {
    return Response.json({ error: (error as Error).message }, { status: 500 });
  }
  const { members } = await loadMembers();

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: ProgressEvent) =>
        controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      const started = Date.now();
      try {
        send({ type: "stage", stage: "upload" });
        const uploaded = await uploadFile(cfg, file, file.name, DIFY_USER);
        const inputs = {
          meeting_file: fileInput(uploaded, file.name),
          members: membersForDify(members),
          meeting_date: meetingDate,
          glossary,
        };
        let finished: Record<string, unknown> | undefined;
        for await (const ev of runWorkflow(
          cfg,
          inputs,
          DIFY_USER,
          request.signal,
        )) {
          const d = ev.data ?? {};
          const stage = stageOfNode(String(d.node_id ?? ""));
          if (ev.event === "node_started" && stage)
            send({ type: "stage", stage });
          if (ev.event === "node_retry" && stage) {
            send({
              type: "retry",
              stage,
              message: "AIが混み合っているため、やり直しています",
            });
          }
          if (ev.event === "workflow_finished") finished = d;
          if (ev.event === "error")
            throw new Error(`Difyのエラー：${ev.message ?? ev.code ?? "不明"}`);
        }
        if (!finished) throw new Error("Difyから結果が届きませんでした");
        // 再試行が入った実行はpartial-succeededになる。どちらも成功として扱う
        if (
          finished.status !== "succeeded" &&
          finished.status !== "partial-succeeded"
        ) {
          throw new Error(
            `議事録を作れませんでした（${String(finished.error ?? finished.status)}）`,
          );
        }
        const parsed = workflowResultSchema.safeParse(finished.outputs);
        if (!parsed.success) throw new Error("Difyの結果の形が想定と違います");
        send({
          type: "result",
          result: parsed.data,
          seconds: Math.round((Date.now() - started) / 1000),
        });
      } catch (error) {
        // 画面を閉じた・中止したときは、送り先がないので何もしない
        if (!request.signal.aborted)
          send({ type: "error", message: (error as Error).message });
      } finally {
        try {
          controller.close();
        } catch {
          // 中止で閉じられていれば何もしない
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
      // 途中のサーバーがまとめて送らないようにする
      "X-Content-Type-Options": "nosniff",
    },
  });
}
