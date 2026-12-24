// DifyのワークフローのDSLを作り、dify/*.ymlに書き出す（npm run build:dify）
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { toYaml } from "@/dify/nodes";
import { buildProbe } from "@/dify/probe";
import { APP_NAME, buildWorkflow } from "@/dify/workflow";

const GENERATED =
  "src/scripts/build-dify-dsl.tsで生成するファイル。直接編集せず、dify/とsrc/dify/の元のファイルを直して作り直す";

const files: [string, object, string][] = [
  ["meeting-minutes.yml", buildWorkflow(), `${APP_NAME}（Difyのワークフロー）`],
  ["probe.yml", buildProbe(), `${APP_NAME}（動作確認用のワークフロー）`],
];

for (const [name, dsl, title] of files) {
  writeFileSync(
    join(import.meta.dirname, "../../dify", name),
    toYaml(dsl, [title, GENERATED, ""]),
  );
  console.log(`dify/${name}を書き出しました`);
}
