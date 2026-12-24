// DifyのAPIの部品のテスト。実行：npm test
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fileInput, parseSse, type WorkflowEvent } from "@/lib/dify";
import { extensionOf, formatOf } from "@/lib/file-formats";

/** 文字列を、決めた区切りで分けて届くストリームにする（ネットワークで途中で切れて届く場合を再現する） */
function streamOf(chunks: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const c of chunks) controller.enqueue(encoder.encode(c));
      controller.close();
    },
  });
}

describe("Server-Sent Eventsの読み取り", () => {
  it("途中で切れて届いても、空行までためてから1つのイベントにする", async () => {
    const events: WorkflowEvent[] = [];
    const stream = streamOf([
      'data: {"event":"workflow_started","task_id":"t1"}\n\nevent: ping\n\nda',
      'ta: {"event":"node_started","data":{"title":"文字',
      '起こし"}}\r\n\r\ndata: {"event":"workflow_finished","data":{"status":"succeeded"}}\n\n',
    ]);
    for await (const ev of parseSse(stream)) events.push(ev);
    assert.deepEqual(
      events.map((e) => [e.event, e.data?.title ?? e.data?.status ?? null]),
      [
        ["workflow_started", null],
        ["node_started", "文字起こし"],
        ["workflow_finished", "succeeded"],
      ],
    );
  });
});

describe("ファイルの形式", () => {
  it("拡張子は小文字で取り出し、対応する形式だけ受け付ける", () => {
    assert.equal(extensionOf("Meeting.MP3"), "mp3");
    assert.equal(extensionOf("README"), "");
    assert.equal(formatOf("a.vtt")?.kind, "document");
    assert.equal(formatOf("a.m4a")?.mime, "audio/mp4");
    assert.equal(formatOf("a.exe"), undefined);
  });

  it("ワークフローの入力は、音声ならaudio、それ以外はdocument", () => {
    const uploaded = {
      id: "f1",
      name: "",
      size: 0,
      extension: "",
      mime_type: "",
    };
    assert.deepEqual(fileInput(uploaded, "a.wav"), {
      type: "audio",
      transfer_method: "local_file",
      upload_file_id: "f1",
    });
    assert.equal(fileInput(uploaded, "a.pdf").type, "document");
  });
});
