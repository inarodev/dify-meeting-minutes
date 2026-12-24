import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { extensionOf, formatOf } from "@/lib/file-formats";

describe("ファイルの形式", () => {
  it("拡張子は小文字で取り出し、対応する形式だけ受け付ける", () => {
    assert.equal(extensionOf("Meeting.MP3"), "mp3");
    assert.equal(extensionOf("README"), "");
    assert.equal(formatOf("a.vtt")?.kind, "document");
    assert.equal(formatOf("a.m4a")?.mime, "audio/mp4");
    assert.equal(formatOf("a.exe"), undefined);
  });
});
