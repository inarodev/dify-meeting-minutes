import { expect, test } from "@playwright/test";
import { findA11yViolations } from "@/tests/e2e/support/axe";
import {
  mockMinutesApi,
  openUpload,
  startWithText,
  SUCCESS,
} from "@/tests/e2e/support/minutes";

// 各画面のアクセシビリティ（axe、WCAG 2のA・AA）。違反がないことを期待する

test("ファイルを選ぶ画面（エラーを出した状態も）", async ({ page }) => {
  await openUpload(page);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(await findA11yViolations(page)).toEqual([]);

  await page.getByLabel("ファイルを選ぶ").setInputFiles({
    name: "photo.png",
    mimeType: "image/png",
    buffer: Buffer.from("x"),
  });
  await expect(page.getByRole("alert").filter({ hasText: /./ })).toBeVisible();
  expect(await findA11yViolations(page)).toEqual([]);
});

test("進み具合の画面", async ({ page }) => {
  // 結果を返さないまま止め、進み具合の画面を調べる
  await page.route("**/api/minutes", () => new Promise(() => {}));
  await startWithText(page);
  await expect(
    page.getByRole("heading", { level: 1, name: "議事録を作っています" }),
  ).toBeVisible();
  expect(await findA11yViolations(page)).toEqual([]);
});

test("確認・修正の画面（書き起こしを開いた状態も）", async ({ page }) => {
  await mockMinutesApi(page, SUCCESS);
  await startWithText(page);
  await expect(
    page.getByRole("heading", { level: 1, name: "確認して、登録します" }),
  ).toBeVisible();
  expect(await findA11yViolations(page)).toEqual([]);

  await page.getByText("書き起こし・取り出した本文", { exact: true }).click();
  await expect(page.getByLabel("書き起こし・取り出した本文")).toBeVisible();
  expect(await findA11yViolations(page)).toEqual([]);
});

test("これまでの議事録", async ({ page }) => {
  await page.goto("/history");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(await findA11yViolations(page)).toEqual([]);
});
