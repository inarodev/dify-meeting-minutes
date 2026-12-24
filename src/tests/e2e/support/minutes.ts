import type { Page } from "@playwright/test";
import result from "@/tests/e2e/fixtures/minutes-result.json" with { type: "json" };

// 架空の会議（testdata/scenarios/05-vague-assignee）をDifyに流したときの結果。担当者が未定のToDoが3件ある
export const RESULT = result;

type Event = Record<string, unknown>;

/** /api/minutes（Difyへの実行）を、決まったイベントの列に差し替える */
export async function mockMinutesApi(page: Page, events: Event[]) {
  await page.route("**/api/minutes", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/x-ndjson; charset=utf-8",
      body: events.map((e) => JSON.stringify(e)).join("\n") + "\n",
    }),
  );
}

export const SUCCESS: Event[] = [
  { type: "stage", stage: "upload" },
  { type: "stage", stage: "read" },
  { type: "stage", stage: "classify" },
  { type: "stage", stage: "write" },
  { type: "stage", stage: "finish" },
  { type: "result", result: RESULT, seconds: 12 },
];

/**
 * 「ファイルを選ぶ」画面を開き、Reactが動き出すまで待つ。
 * 画面の中身はあとから流れてくるので、Reactが動く前にファイルを選ぶと、選んだことが伝わらない
 */
export async function openUpload(page: Page) {
  await page.goto("/");
  await page.waitForFunction(() => {
    const input = document.querySelector('input[type="file"]');
    return (
      input !== null &&
      Object.keys(input).some((key) => key.startsWith("__reactProps"))
    );
  });
}

/** テキストのファイルを選んで「議事録を作る」を押す */
export async function startWithText(page: Page) {
  await openUpload(page);
  await page.getByLabel("ファイルを選ぶ").setInputFiles({
    name: "meeting.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("加藤：では始めます。\n石川：よろしくお願いします。"),
  });
  await page.getByRole("button", { name: "議事録を作る" }).click();
}
