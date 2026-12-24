// DSL（dify/*.yml）を、Difyに読み込む前に確かめるテスト。実行：npm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { z } from "zod";
import { loadCodeNode } from "@/dify/code-node";
import { toYaml } from "@/dify/nodes";
import { buildProbe } from "@/dify/probe";
import { buildWorkflow } from "@/dify/workflow";
import { type DslNode, dslSchema } from "@/schemas/dify-dsl";
import { meetingTypeSchema } from "@/schemas/minutes";

type JsonSchemaNode = { properties?: Record<string, JsonSchemaNode> };

/** JSONスキーマのプロパティ名を、入れ子も含めて「a.b」の形で並べる */
function schemaPaths(schema: JsonSchemaNode, prefix = ""): string[] {
  return Object.entries(schema.properties ?? {}).flatMap(([name, sub]) => [
    `${prefix}${name}`,
    ...schemaPaths(sub, `${prefix}${name}.`),
  ]);
}

/** ノードが出す変数の名前 */
function outputsOf({ data }: DslNode): string[] {
  switch (data.type) {
    case "start":
      return data.variables.map((v) => v.variable);
    case "llm": {
      if (!data.structured_output) return ["text"];
      return [
        "text",
        "structured_output",
        ...schemaPaths(data.structured_output.schema).map(
          (p) => `structured_output.${p}`,
        ),
      ];
    }
    case "code":
      return Object.keys(data.outputs);
    case "http-request":
      return ["body", "status_code", "headers", "files"];
    case "document-extractor":
      return ["text"];
    case "variable-aggregator":
      return ["output"];
    default:
      return [];
  }
}

/** ノードが参照している変数（[ノードID, 変数名, ...]） */
function referencesOf({ data }: DslNode): string[][] {
  const refs = [...JSON.stringify(data).matchAll(/\{\{#([^#]+)#\}\}/g)].map(
    (m) => m[1].split("."),
  );
  switch (data.type) {
    case "code":
    case "end":
      return [
        ...refs,
        ...(data.type === "code" ? data.variables : data.outputs).map(
          (v) => v.value_selector,
        ),
      ];
    case "variable-aggregator":
      return [...refs, ...data.variables];
    case "document-extractor":
      return [...refs, data.variable_selector];
    case "if-else":
      return [
        ...refs,
        ...data.cases.flatMap((c) =>
          c.conditions.map((x) => x.variable_selector),
        ),
      ];
    default:
      return refs;
  }
}

/** IF/ELSEのノードから出せる線の名前 */
function handlesOf({ data }: DslNode): string[] {
  if (data.type !== "if-else") return ["source"];
  return [...data.cases.map((c) => c.case_id), "false"];
}

const FILE_ATTRIBUTES = [
  "type",
  "size",
  "name",
  "mime_type",
  "transfer_method",
  "url",
  "extension",
  "related_id",
];

function checkDsl(name: string, built: object, fileName: string) {
  const dsl = dslSchema.parse(built);
  const { nodes, edges } = dsl.workflow.graph;
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const nodeOf = (id: string) => {
    const node = byId.get(id);
    assert.ok(node, `ノードがない：${id}`);
    return node;
  };
  const parents = (id: string) =>
    edges.filter((e) => e.target === id).map((e) => e.source);
  /** idより前に実行されうるノード（線を逆にたどって着くノード） */
  const ancestors = (id: string) => {
    const seen = new Set<string>();
    const stack = parents(id);
    for (let p = stack.pop(); p !== undefined; p = stack.pop()) {
      if (seen.has(p)) continue;
      seen.add(p);
      stack.push(...parents(p));
    }
    return seen;
  };

  describe(name, () => {
    it(`${fileName}が最新（npm run build:dify で作り直したもの）`, () => {
      const file = readFileSync(
        join(import.meta.dirname, "../../dify", fileName),
        "utf8",
      );
      assert.equal(
        file.slice(file.indexOf("\napp:") + 1),
        toYaml(built, []).replace(/^\n/, ""),
      );
    });

    it("ワークフローのモードで、DSLのバージョンは0.7.0", () => {
      assert.equal(dsl.app.mode, "workflow");
      assert.equal(dsl.version, "0.7.0");
    });

    it("ノードのIDが重ならず、線は実在するノードどうしをつなぐ", () => {
      assert.equal(byId.size, nodes.length);
      for (const e of edges) {
        assert.ok(byId.has(e.source), `線の元がない：${e.source}`);
        assert.ok(byId.has(e.target), `線の先がない：${e.target}`);
      }
    });

    it("IF/ELSEの線は、条件の名前かfalseから出る", () => {
      for (const e of edges) {
        assert.ok(
          handlesOf(nodeOf(e.source)).includes(e.sourceHandle),
          `${e.source}から${e.sourceHandle}の線は出せない`,
        );
      }
      for (const n of nodes.filter((x) => x.data.type === "if-else")) {
        for (const c of handlesOf(n))
          assert.ok(
            edges.some((e) => e.source === n.id && e.sourceHandle === c),
            `${n.id}の${c}の線がない`,
          );
      }
    });

    it("どのノードも開始からたどり着け、終了以外は次のノードがある", () => {
      for (const n of nodes) {
        if (n.data.type !== "start")
          assert.ok(
            ancestors(n.id).has("start"),
            `開始からたどり着けない：${n.id}`,
          );
        if (n.data.type !== "end")
          assert.ok(
            edges.some((e) => e.source === n.id),
            `次のノードがない：${n.id}`,
          );
      }
    });

    it("参照している変数は、先に実行されるノードの実在する出力", () => {
      for (const n of nodes) {
        const before = ancestors(n.id);
        for (const ref of referencesOf(n)) {
          const [nodeId, ...path] = ref;
          if (nodeId === "sys" || nodeId === "env") continue;
          assert.ok(
            before.has(nodeId),
            `${n.id}が、先に実行されないノードを参照している：${ref.join(".")}`,
          );
          const source = nodeOf(nodeId);
          // ファイルの変数は、3つ目に属性名を付けて使える（例：start.meeting_file.type）
          const isFileAttr =
            source.data.type === "start" &&
            path.length === 2 &&
            FILE_ATTRIBUTES.includes(path[1]);
          assert.ok(
            outputsOf(source).includes(path.join(".")) || isFileAttr,
            `${n.id}が、ない変数を参照している：${ref.join(".")}`,
          );
        }
      }
    });

    it("終了ノードが複数あっても、出力の名前が重ならない（Difyのチェックリストの決まり）", () => {
      const names = nodes.flatMap(({ data }) =>
        data.type === "end" ? data.outputs.map((o) => o.variable) : [],
      );
      assert.deepEqual(
        names.filter((n, i) => names.indexOf(n) !== i),
        [],
      );
    });

    it("コードノードの入力と出力の名前が重ならない", () => {
      for (const { id, data } of nodes) {
        if (data.type !== "code") continue;
        const inputs = data.variables.map((v) => v.variable);
        for (const out of Object.keys(data.outputs))
          assert.ok(!inputs.includes(out), `${id}：${out}`);
      }
    });

    it("シークレットや環境変数の値が入っていない", () => {
      assert.deepEqual(dsl.workflow.environment_variables, []);
      const text = JSON.stringify(built);
      assert.doesNotMatch(
        text,
        /app-[A-Za-z0-9]{16,}|AIza[0-9A-Za-z_-]{20,}|AQ\.[0-9A-Za-z_-]{20,}/,
      );
    });
  });
}

checkDsl("本番のワークフロー", buildWorkflow(), "meeting-minutes.yml");
checkDsl("動作確認用のワークフロー", buildProbe(), "probe.yml");

describe("本番のワークフローの中身", () => {
  const { nodes } = dslSchema.parse(buildWorkflow()).workflow.graph;
  const llmNodes = nodes.flatMap(({ id, data }) =>
    data.type === "llm" ? [{ id, data }] : [],
  );
  const llmNode = (id: string) => {
    const node = llmNodes.find((n) => n.id === id);
    assert.ok(node, `LLMのノードがない：${id}`);
    return node.data;
  };

  it("会議の種類の判定は、src/schemas/minutes.tsの5つから選ぶ", () => {
    const schema = z
      .object({ enum: z.array(z.string()) })
      .parse(
        llmNode("classify").structured_output?.schema.properties.meeting_type,
      );
    assert.deepEqual(schema.enum, [...meetingTypeSchema.options]);
  });

  it("判定に失敗したときの答え（その他）は、テンプレートを選ぶノードが受け付ける", () => {
    const fallback = llmNode("classify").default_value?.find(
      (v) => v.key === "structured_output",
    );
    assert.ok(fallback, "判定に失敗したときの答えがない");
    const { meeting_type } = z
      .object({ meeting_type: z.string() })
      .parse(JSON.parse(fallback.value));
    assert.equal(
      loadCodeNode("pick_template.js")({ classified_type: meeting_type })
        .meeting_type,
      meeting_type,
    );
  });

  it("LLMはどれも再試行し、書き起こし・議事録・ToDoは3.5 Flash-Lite、判定は3.1 Flash-Lite", () => {
    assert.deepEqual(
      Object.fromEntries(llmNodes.map((n) => [n.id, n.data.model.name])),
      {
        transcribe: "gemini-3.5-flash-lite",
        speaker_names: "gemini-3.5-flash-lite",
        classify: "gemini-3.1-flash-lite",
        minutes: "gemini-3.5-flash-lite",
        todos: "gemini-3.5-flash-lite",
      },
    );
    for (const n of llmNodes) {
      assert.equal(n.data.retry_config.retry_enabled, true, n.id);
    }
  });

  it("文字起こしのLLMには、音声のファイルそのものを渡す", () => {
    const user = llmNode("transcribe").prompt_template.find(
      (p) => p.role === "user",
    );
    assert.ok(user, "userのメッセージがない");
    assert.match(user.text, /\{\{#start\.meeting_file#\}\}/);
  });
});
