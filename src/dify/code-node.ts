// コードノードのJavaScriptを、Difyに埋め込む形にする（テストとDSLの生成で使う）
import { readFileSync, readdirSync } from "node:fs";
import { basename, join } from "node:path";
import vm from "node:vm";
import { z } from "zod";

const ROOT = join(import.meta.dirname, "../..");

const outputSchema = z.record(z.string(), z.unknown());

/** dify/templates/の議事録のテンプレート（ファイル名 → 中身） */
function templates(): Record<string, string> {
  const dir = join(ROOT, "dify/templates");
  return Object.fromEntries(
    readdirSync(dir)
      .filter((name) => name.endsWith(".md"))
      .sort()
      .map((name) => [
        basename(name, ".md"),
        readFileSync(join(dir, name), "utf8").trim(),
      ]),
  );
}

/** dify/code/のファイルを読み、テンプレートを差し込んだソースを返す */
export function codeNodeSource(fileName: string): string {
  const source = readFileSync(join(ROOT, "dify/code", fileName), "utf8");
  if (!source.includes("/* @templates */")) return source;
  return source.replace(
    "/* @templates */ {}",
    JSON.stringify(templates(), null, 2),
  );
}

/**
 * コードノードのmain関数を、テストから呼べる形で取り出す。
 * vmで別の実行環境として動かし、Difyと同じく他のファイルを読めない状態にする。
 * 戻り値はJSONを通して、テストで比べやすい普通のオブジェクトにする。
 */
export function loadCodeNode(
  fileName: string,
): (inputs: Record<string, unknown>) => Record<string, unknown> {
  const main: unknown = vm.runInNewContext(
    `${codeNodeSource(fileName)}\nmain;`,
  );
  if (typeof main !== "function") {
    throw new Error(`${fileName}にmain関数がありません`);
  }
  return (inputs) =>
    outputSchema.parse(JSON.parse(JSON.stringify(main(inputs))));
}
