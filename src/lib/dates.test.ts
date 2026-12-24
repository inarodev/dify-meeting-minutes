import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { validDate } from "@/lib/dates";

describe("日付のチェック", () => {
  it("範囲内の実在する日付だけを受け付ける", () => {
    assert.equal(validDate("2026-12-11"), true);
    assert.equal(validDate("0011-12-16"), false);
    assert.equal(validDate("2026-02-30"), false);
    assert.equal(validDate("2026-1-5"), false);
  });
});
