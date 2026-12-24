// DSL（dify/*.yml）を、Difyに読み込む前に確かめるテスト。実行：npm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { meetingTypeSchema } from "@/schemas/minutes";
import { loadCodeNode } from "@/dify/code-node";
import { toYaml } from "@/dify/nodes";
import { buildProbe } from "@/dify/probe";
import { buildWorkflow } from "@/dify/workflow";

type Data = Record<string, unknown> & { type: string; title: string };
type Node = { id: string; data: Data };
type Edge = { source: string; sourceHandle: string; target: string };
type Dsl = ReturnType<typeof buildWorkflow>;

/** JSONスキーマのプロパティ名を、入れ子も含めて「a.b」の形で並べる */
function schemaPaths(schema: Record<string, unknown>, prefix = ""): string[] {
  const props = (schema.properties ?? {}) as Record<
    string,
    Record<string, unknown>
  >;
  return Object.entries(props).flatMap(([name, sub]) => [
    `${prefix}${name}`,
    ...schemaPaths(sub, `${prefix}${name}.`),
  ]);
}

/** ノードが出す変数の名前 */
function outputsOf(node: Node): string[] {
  const d = node.data;
  switch (d.type) {
    case "start":
      return (d.variables as { variable: string }[]).map((v) => v.variable);
    case "llm": {
      const structured = d.structured_output as
        { schema: Record<string, unknown> } | undefined;
      return [
        "text",
        ...(structured
          ? [
              "structured_output",
              ...schemaPaths(structured.schema).map(
                (p) => `structured_output.${p}`,
              ),
            ]
          : []),
      ];
    }
    case "code":
      return Object.keys(d.outputs as object);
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
function referencesOf(node: Node): string[][] {
  const refs: string[][] = [];
  for (const m of JSON.stringify(node.data).matchAll(/\{\{#([^#]+)#\}\}/g))
    refs.push(m[1]!.split("."));
  const d = node.data;
  const add = (s: unknown) => refs.push(s as string[]);
  if (d.type === "code")
    (d.variables as { value_selector: string[] }[]).forEach((v) =>
      add(v.value_selector),
    );
  if (d.type === "end")
    (d.outputs as { value_selector: string[] }[]).forEach((v) =>
      add(v.value_selector),
    );
  if (d.type === "variable-aggregator")
    (d.variables as string[][]).forEach(add);
  if (d.type === "document-extractor") add(d.variable_selector);
  if (d.type === "if-else")
    for (const c of d.cases as {
      conditions: { variable_selector: string[] }[];
    }[])
      c.conditions.forEach((x) => add(x.variable_selector));
  return refs;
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

function checkDsl(name: string, dsl: Dsl, fileName: string) {
  const nodes = dsl.workflow.graph.nodes as unknown as Node[];
  const edges = dsl.workflow.graph.edges as unknown as Edge[];
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const parents = (id: string) =>
    edges.filter((e) => e.target === id).map((e) => e.source);
  /** idより前に実行されうるノード（線を逆にたどって着くノード） */
  const ancestors = (id: string) => {
    const seen = new Set<string>();
    const stack = parents(id);
    while (stack.length) {
      const p = stack.pop()!;
      if (!seen.has(p)) {
        seen.add(p);
        stack.push(...parents(p));
      }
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
        toYaml(dsl, []).replace(/^\n/, ""),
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
        const d = byId.get(e.source)!.data;
        const handles =
          d.type === "if-else"
            ? [
                ...(d.cases as { case_id: string }[]).map((c) => c.case_id),
                "false",
              ]
            : ["source"];
        assert.ok(
          handles.includes(e.sourceHandle),
          `${e.source}から${e.sourceHandle}の線は出せない`,
        );
      }
      for (const n of nodes.filter((x) => x.data.type === "if-else")) {
        const cases = [
          ...(n.data.cases as { case_id: string }[]).map((c) => c.case_id),
          "false",
        ];
        for (const c of cases)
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
            before.has(nodeId!),
            `${n.id}が、先に実行されないノードを参照している：${ref.join(".")}`,
          );
          const source = byId.get(nodeId!)!;
          const outputs = outputsOf(source);
          // ファイルの変数は、3つ目に属性名を付けて使える（例：start.meeting_file.type）
          const isFileAttr =
            source.data.type === "start" &&
            path.length === 2 &&
            FILE_ATTRIBUTES.includes(path[1]!);
          assert.ok(
            outputs.includes(path.join(".")) || isFileAttr,
            `${n.id}が、ない変数を参照している：${ref.join(".")}`,
          );
        }
      }
    });

    it("終了ノードが複数あっても、出力の名前が重ならない（Difyのチェックリストの決まり）", () => {
      const names = nodes
        .filter((x) => x.data.type === "end")
        .flatMap((x) =>
          (x.data.outputs as { variable: string }[]).map((o) => o.variable),
        );
      assert.deepEqual(
        names.filter((n, i) => names.indexOf(n) !== i),
        [],
      );
    });

    it("コードノードの入力と出力の名前が重ならない", () => {
      for (const n of nodes.filter((x) => x.data.type === "code")) {
        const inputs = (n.data.variables as { variable: string }[]).map(
          (v) => v.variable,
        );
        for (const out of Object.keys(n.data.outputs as object))
          assert.ok(!inputs.includes(out), `${n.id}：${out}`);
      }
    });

    it("シークレットや環境変数の値が入っていない", () => {
      assert.deepEqual(dsl.workflow.environment_variables, []);
      const text = JSON.stringify(dsl);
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
  const dsl = buildWorkflow();
  const nodes = dsl.workflow.graph.nodes as unknown as Node[];
  const node = (id: string) => nodes.find((n) => n.id === id)!.data;

  it("会議の種類の判定は、src/schemas/minutes.tsの5つから選ぶ", () => {
    const schema = (
      node("classify").structured_output as {
        schema: { properties: { meeting_type: { enum: string[] } } };
      }
    ).schema;
    assert.deepEqual(schema.properties.meeting_type.enum, [
      ...meetingTypeSchema.options,
    ]);
  });

  it("判定に失敗したときの答え（その他）は、テンプレートを選ぶノードが受け付ける", () => {
    const fallback = (
      node("classify").default_value as { key: string; value: string }[]
    ).find((v) => v.key === "structured_output")!;
    const { meeting_type } = JSON.parse(fallback.value) as {
      meeting_type: string;
    };
    assert.equal(
      loadCodeNode("pick_template.js")({ classified_type: meeting_type })
        .meeting_type,
      meeting_type,
    );
  });

  it("LLMはどれも再試行し、書き起こし・議事録・ToDoは3.5 Flash-Lite、判定は3.1 Flash-Lite", () => {
    const models = Object.fromEntries(
      nodes
        .filter((n) => n.data.type === "llm")
        .map((n) => [n.id, (n.data.model as { name: string }).name]),
    );
    assert.deepEqual(models, {
      transcribe: "gemini-3.5-flash-lite",
      speaker_names: "gemini-3.5-flash-lite",
      classify: "gemini-3.1-flash-lite",
      minutes: "gemini-3.5-flash-lite",
      todos: "gemini-3.5-flash-lite",
    });
    for (const n of nodes.filter((x) => x.data.type === "llm")) {
      assert.equal(
        (n.data.retry_config as { retry_enabled: boolean }).retry_enabled,
        true,
        n.id,
      );
    }
  });

  it("文字起こしのLLMには、音声のファイルそのものを渡す", () => {
    const user = (
      node("transcribe").prompt_template as { role: string; text: string }[]
    ).find((p) => p.role === "user")!;
    assert.match(user.text, /\{\{#start\.meeting_file#\}\}/);
  });
});
