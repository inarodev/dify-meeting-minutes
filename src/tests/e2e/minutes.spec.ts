import { expect, test } from "@playwright/test";
import {
  mockMinutesApi,
  openUpload,
  RESULT,
  startWithText,
  SUCCESS,
} from "@/tests/e2e/support/minutes";

test.describe("ファイルを選ぶ", () => {
  test("ファイルを選ぶまで「議事録を作る」は押せない", async ({ page }) => {
    await openUpload(page);
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "会議のファイルから、議事録とToDoを作ります",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "議事録を作る" }),
    ).toBeDisabled();
  });

  test("対応していない形式は、理由を出して受け付けない", async ({ page }) => {
    await openUpload(page);
    await page.getByLabel("ファイルを選ぶ").setInputFiles({
      name: "photo.png",
      mimeType: "image/png",
      buffer: Buffer.from("x"),
    });
    await expect(
      page.getByRole("alert").filter({ hasText: /./ }),
    ).toContainText("この形式は読み込めません");
    await expect(
      page.getByRole("button", { name: "議事録を作る" }),
    ).toBeDisabled();
  });

  test("選んだファイルの名前と種類を出す", async ({ page }) => {
    await openUpload(page);
    await page.getByLabel("ファイルを選ぶ").setInputFiles({
      name: "zoom.vtt",
      mimeType: "text/vtt",
      buffer: Buffer.from("WEBVTT"),
    });
    await expect(page.getByText("zoom.vtt")).toBeVisible();
    await expect(page.getByText(/^字幕・/)).toBeVisible();
    await expect(
      page.getByRole("button", { name: "議事録を作る" }),
    ).toBeEnabled();
  });
});

test.describe("作成から確認まで（Difyの結果は差し替え）", () => {
  test("結果を出し、未定の担当者を直すと札と件数が減る", async ({ page }) => {
    await mockMinutesApi(page, SUCCESS);
    await startWithText(page);

    await expect(
      page.getByRole("heading", { level: 1, name: "確認して、登録します" }),
    ).toBeVisible();
    await expect(page.getByLabel("会議名")).toHaveValue(RESULT.title);
    await expect(
      page.getByText("担当者か期限が決まっていないToDoが3件あります"),
    ).toBeVisible();
    await expect(page.getByText("担当者未定", { exact: true })).toHaveCount(3);

    // 2件目のToDoの担当者を選ぶ
    await page
      .getByRole("group", { name: "ToDo 2" })
      .getByLabel("担当者")
      .selectOption("小野 さくら");
    await expect(page.getByText("担当者未定", { exact: true })).toHaveCount(2);
    await expect(
      page.getByText("担当者か期限が決まっていないToDoが2件あります"),
    ).toBeVisible();
    // 議事録のプレビュー（Googleドキュメントに保存する内容）も変わる
    await expect(page.getByRole("cell", { name: "小野 さくら" })).toBeVisible();
  });

  test("ToDoを削除・追加できる", async ({ page }) => {
    await mockMinutesApi(page, SUCCESS);
    await startWithText(page);
    await expect(
      page.getByRole("heading", { name: `ToDo（${RESULT.todos.length}件）` }),
    ).toBeVisible();
    await page.getByRole("button", { name: "ToDo 1を削除" }).click();
    await expect(
      page.getByRole("heading", {
        name: `ToDo（${RESULT.todos.length - 1}件）`,
      }),
    ).toBeVisible();
    await page.getByRole("button", { name: "ToDoを追加" }).click();
    await expect(
      page.getByRole("heading", { name: `ToDo（${RESULT.todos.length}件）` }),
    ).toBeVisible();
  });

  test("「登録せずに最初に戻る」で、ファイルを選ぶ画面に戻る", async ({
    page,
  }) => {
    await mockMinutesApi(page, SUCCESS);
    await startWithText(page);
    await page.getByRole("button", { name: "登録せずに最初に戻る" }).click();
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "会議のファイルから、議事録とToDoを作ります",
      }),
    ).toBeVisible();
  });
});

test.describe("うまくいかなかったとき", () => {
  test("Difyのエラーは、ファイルを選ぶ画面に理由を出す", async ({ page }) => {
    await mockMinutesApi(page, [
      { type: "stage", stage: "upload" },
      { type: "error", message: "Difyのエラー：混み合っています" },
    ]);
    await startWithText(page);
    await expect(
      page.getByRole("alert").filter({ hasText: /./ }),
    ).toContainText("議事録を作れませんでした：Difyのエラー：混み合っています");
  });

  test("作れなかったあとも、選んだファイルと入力した内容が残る", async ({
    page,
  }) => {
    await mockMinutesApi(page, [
      { type: "error", message: "Difyのエラー：混み合っています" },
    ]);
    await openUpload(page);
    await page.getByLabel("ファイルを選ぶ").setInputFiles({
      name: "meeting.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("加藤：では始めます。"),
    });
    await page
      .getByLabel("用語・参加者のメモ")
      .fill("株式会社サンプル物産の佐々木さん");
    await page.getByRole("button", { name: "議事録を作る" }).click();
    await expect(
      page.getByRole("alert").filter({ hasText: /./ }),
    ).toContainText("議事録を作れませんでした");
    await expect(page.getByText("meeting.txt")).toBeVisible();
    await expect(page.getByLabel("用語・参加者のメモ")).toHaveValue(
      "株式会社サンプル物産の佐々木さん",
    );
    await expect(
      page.getByRole("button", { name: "議事録を作る" }),
    ).toBeEnabled();
  });

  test("文字を読み取れなかったとき（画像だけのPDFなど）は、その旨を出す", async ({
    page,
  }) => {
    await mockMinutesApi(page, [
      { type: "result", result: { status: "empty", charCount: 0 }, seconds: 3 },
    ]);
    await startWithText(page);
    await expect(
      page.getByRole("alert").filter({ hasText: /./ }),
    ).toContainText("ファイルから文字を読み取れませんでした");
  });
});

test("これまでの議事録のページを開ける", async ({ page }) => {
  await page.goto("/history");
  await expect(
    page.getByRole("heading", { level: 1, name: "これまでの議事録" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "これまでの議事録" }),
  ).toHaveAttribute("aria-current", "page");
});
