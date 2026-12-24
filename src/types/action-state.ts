import type { RegisterResult } from "@/schemas/minutes";

export type ActionState =
  | { status: "idle" }
  | { status: "error"; message?: string; fieldErrors?: Record<string, string> }
  | { status: "success" };

/** 登録は、完了の画面にドキュメントのURLと件数を出すので、成功したときに結果も返す */
export type RegisterActionState =
  | Exclude<ActionState, { status: "success" }>
  | { status: "success"; result: RegisterResult };
