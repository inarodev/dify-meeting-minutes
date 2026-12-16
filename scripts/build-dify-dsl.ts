// DifyのワークフローのDSLを作り、dify/*.ymlに書き出す（npm run build:dify）
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { toYaml } from "../dify/nodes.ts";
import { buildProbe } from "../dify/probe.ts";

const GENERATED = "scripts/build-dify-dsl.tsで生成するファイル。直接編集せず、dify/の元のファイルを直して作り直す";

const files: [string, object, string][] = [
  ["probe.yml", buildProbe(), "議事録・タスク自動化（動作確認用のワークフロー）"],
];

for (const [name, dsl, title] of files) {
  writeFileSync(join(import.meta.dirname, "../dify", name), toYaml(dsl, [title, GENERATED, ""]));
  console.log(`dify/${name}を書き出しました`);
}
