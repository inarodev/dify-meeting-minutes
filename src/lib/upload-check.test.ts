import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { checkUpload } from "@/lib/upload-check";

describe("アップロードするファイルのチェック", () => {
  it("形式とサイズ", () => {
    assert.equal(checkUpload("meeting.mp3", 10 * 1024 * 1024), null);
    assert.equal(checkUpload("minutes.PDF", 1024), null);
    assert.match(checkUpload("photo.png", 1024) ?? "", /読み込めません/);
    assert.match(checkUpload("big.wav", 51 * 1024 * 1024) ?? "", /50MBまで/);
    assert.match(checkUpload("big.pdf", 16 * 1024 * 1024) ?? "", /15MBまで/);
    assert.match(checkUpload("empty.txt", 0) ?? "", /空/);
  });
});
