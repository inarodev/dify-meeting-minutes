import type { History } from "@/schemas/history";

export type HistoryResult =
  { status: "ok"; history: History } | { status: "error"; message: string };
