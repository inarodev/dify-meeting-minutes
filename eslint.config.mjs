import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // チェックしないファイル
  globalIgnores([
    // Next.jsのビルド成果物と、自動で作られる型定義
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Playwrightの実行結果とレポート
    "test-results/**",
    "playwright-report/**",
    // テストデータの生成物
    "testdata/out/**",
  ]),
  {
    // Difyのコードノードは、main関数を定義すればDifyが呼ぶ。ファイルの中では使わないので警告しない
    files: ["dify/code/*.js"],
    rules: { "@typescript-eslint/no-unused-vars": ["warn", { varsIgnorePattern: "^main$" }] },
  },
  {
    // GASは全部のファイルで関数と定数を共有し、doPost・setupなどはGASが呼ぶ。ファイル単体では使われていないように見えるので警告しない
    files: ["gas/*.js"],
    rules: { "@typescript-eslint/no-unused-vars": "off" },
  },
]);

export default eslintConfig;
