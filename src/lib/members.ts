import type { Member } from "@/schemas/members";

/** Difyのワークフローの入力「メンバー表」の形（1行に1人、「名前（呼ばれ方）」） */
export function membersForDify(members: Member[]): string {
  return members.map((m) => `${m.name}（${m.call}）`).join("\n");
}
