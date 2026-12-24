import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readNdjson } from "@/lib/ndjson";

describe("NDJSONを読む", () => {
  it("行の途中で切れて届いても、1行ずつ読める", async () => {
    const chunks = ['{"a":1}\n{"b"', ":2}\n", '{"c":3}'];
    const stream = new ReadableStream<Uint8Array>({
      start(c) {
        for (const chunk of chunks) c.enqueue(new TextEncoder().encode(chunk));
        c.close();
      },
    });
    const out = [];
    for await (const item of readNdjson(stream)) out.push(item);
    assert.deepEqual(out, [{ a: 1 }, { b: 2 }, { c: 3 }]);
  });
});
