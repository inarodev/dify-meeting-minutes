// メンバー表（スプレッドシートの「メンバー表」と同じ項目）
export type Member = { name: string; call: string; email?: string };

/** Difyのワークフローの入力「メンバー表」の形（1行に1人、「名前（呼ばれ方）」） */
export function membersForDify(members: Member[]): string {
  return members.map((m) => `${m.name}（${m.call}）`).join("\n");
}
