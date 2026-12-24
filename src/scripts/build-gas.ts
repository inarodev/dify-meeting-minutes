// GASのメンバー表の初期値（gas/members.js）を、src/data/members.jsonから作る（npm run build:gas）。
// メールアドレスは入れない（GASのsetupが、スクリプトプロパティのDEMO_EMAILを入れる）
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import data from "@/data/members.json";

const ROOT = join(import.meta.dirname, "../..");

export function renderMembers(): string {
  const rows = data.members.map(
    (m) => `  ${JSON.stringify({ name: m.name, call: m.call })},`,
  );
  return [
    "// src/scripts/build-gas.tsで生成するファイル。直接編集せず、src/data/members.jsonを直して npm run build:gas で作り直す",
    "// setupがメンバー表に入れる架空のメンバー（社内の人だけ。先方の人は入れない）",
    "const MEMBERS = [",
    ...rows,
    "];",
    "",
  ].join("\n");
}

if (import.meta.main) {
  writeFileSync(join(ROOT, "gas/members.js"), renderMembers());
  console.log("gas/members.jsを書き出しました");
}
