import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { gasConfigFromEnv, gasConfigured } from "@/config/env";
import { listMeetings } from "@/lib/gas";
import { errorMessage } from "@/lib/utils";
import type { History } from "@/schemas/history";

// 登録したら、この名前でキャッシュを捨てる（src/actions/minutes.ts）
export const HISTORY_TAG = "history";

export type HistoryResult =
  { status: "ok"; history: History } | { status: "error"; message: string };

async function fetchHistory(): Promise<History> {
  "use cache";
  // GASの呼び出しは1回に3秒ほどかかる。スプレッドシートを手で直したときのために、5分たったら裏で読み直す
  cacheLife({ revalidate: 300 });
  cacheTag(HISTORY_TAG);
  return listMeetings(gasConfigFromEnv());
}

export async function getHistory(): Promise<HistoryResult> {
  if (!gasConfigured()) {
    return {
      status: "error",
      message:
        "GASの設定が済んでいないため、まだ表示できません（docs/gas-setup.md）",
    };
  }
  try {
    return { status: "ok", history: await fetchHistory() };
  } catch (error) {
    return {
      status: "error",
      message: `スプレッドシートの会議一覧を読めませんでした：${errorMessage(error)}`,
    };
  }
}

/** 「これまでの議事録」をすぐ開けるよう、まだ読んでいなければ裏で読み始めておく */
export function prefetchHistory(): void {
  if (gasConfigured()) fetchHistory().catch(() => {});
}
