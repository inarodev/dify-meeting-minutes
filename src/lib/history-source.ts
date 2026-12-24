// 会議一覧を読む（サーバー側だけで使う）。GASの呼び出しは1回に3秒ほどかかるので、サーバーのメモリに持っておく。
// 会議一覧はこのアプリから登録したときに増えるので、登録したら読み直す（refreshHistory）。
// スプレッドシートを手で直したときのために、5分たったら、手元の分をすぐ返しつつ裏で読み直す
import { gasConfigFromEnv, listMeetings, type MeetingRow } from "@/lib/gas";

export type History = { meetings: MeetingRow[]; spreadsheetUrl: string };

const FRESH_MS = 5 * 60 * 1000;
let cache: { at: number; value: History } | undefined;
let pending: Promise<History> | undefined;

function fetchHistory(): Promise<History> {
  // 同時に何度呼ばれても、GASへの問い合わせは1回にまとめる
  pending ??= listMeetings(gasConfigFromEnv())
    .then((value) => {
      cache = { at: Date.now(), value };
      return value;
    })
    .finally(() => {
      pending = undefined;
    });
  return pending;
}

export async function loadHistory(): Promise<History> {
  if (!cache) return fetchHistory();
  if (Date.now() - cache.at >= FRESH_MS) fetchHistory().catch(() => {});
  return cache.value;
}

/** 登録したあとに呼ぶ。次に履歴を開いたとき、すぐ新しい一覧を出せるよう、裏で読み直しておく */
export function refreshHistory(): void {
  cache = undefined;
  fetchHistory().catch(() => {});
}

/** 画面を開いたときに呼ぶ。まだ読んでいなければ、裏で読み始めておく */
export function warmHistory(): void {
  if (!cache) fetchHistory().catch(() => {});
}
