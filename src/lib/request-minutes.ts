// 画面から/api/minutesを呼び、進み具合を受け取りながら結果を待つ
import { readNdjson } from "@/lib/ndjson";
import { type WorkflowResult } from "@/schemas/minutes";
import {
  apiErrorSchema,
  progressEventSchema,
  type StageKey,
} from "@/schemas/minutes-stream";

type Handlers = {
  onStage: (stage: StageKey) => void;
  onRetry: (message: string) => void;
};

export async function requestMinutes(
  form: FormData,
  signal: AbortSignal,
  { onStage, onRetry }: Handlers,
): Promise<{ result: WorkflowResult; seconds: number }> {
  const res = await fetch("/api/minutes", {
    method: "POST",
    body: form,
    signal,
  });
  if (!res.ok || !res.body) {
    const json = apiErrorSchema.safeParse(await res.json().catch(() => null));
    throw new Error(json.data?.error ?? `サーバーのエラー（${res.status}）`);
  }
  for await (const line of readNdjson(res.body)) {
    const parsed = progressEventSchema.safeParse(line);
    if (!parsed.success) {
      throw new Error("サーバーからの応答の形が想定と違います");
    }
    const event = parsed.data;
    if (event.type === "stage") onStage(event.stage);
    if (event.type === "retry") onRetry(event.message);
    if (event.type === "error") throw new Error(event.message);
    if (event.type === "result") {
      return { result: event.result, seconds: event.seconds };
    }
  }
  throw new Error("結果が届きませんでした。もう一度試してください");
}
