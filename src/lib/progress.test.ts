import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { parse } from "yaml";
import { z } from "zod";
import { stageOfNode, stagesFor, stepStateOf } from "@/lib/progress";

const dslSchema = z.object({
  workflow: z.object({
    graph: z.object({ nodes: z.array(z.object({ id: z.string() })) }),
  }),
});

describe("進み具合の段階", () => {
  it("音声だけ「話者の名前をそろえる」がある", () => {
    assert.ok(stagesFor("audio").some((s) => s.key === "speakers"));
    assert.ok(!stagesFor("document").some((s) => s.key === "speakers"));
  });

  it("DSLのすべてのノードが、どれかの段階に入っている", () => {
    const dsl = dslSchema.parse(
      parse(
        readFileSync(
          new URL("../../dify/meeting-minutes.yml", import.meta.url),
          "utf8",
        ),
      ),
    );
    for (const node of dsl.workflow.graph.nodes) {
      assert.ok(stageOfNode(node.id), `段階が決まっていないノード：${node.id}`);
    }
  });

  it("手順は、いまの番号より前が済み、後ろがまだ", () => {
    assert.deepEqual(
      [0, 1, 2].map((i) => stepStateOf(i, 1)),
      ["done", "current", "todo"],
    );
  });
});
