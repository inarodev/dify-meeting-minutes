// 紹介用の素材を作る：画面を実際に操作し、本物のDifyで議事録を作って登録するまでを録画し、スクリーンショットを撮る。
// 実行：npm run dev を起動しておき、npm run demo:capture
// 書き出し先：demo-output/（スクリーンショットと、録画のwebm）
// 登録はカレンダーとメールのオプションを外して行う（予定とメールを増やさないため）
import { mkdirSync, readdirSync, renameSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const ROOT = join(import.meta.dirname, "../..");
const OUT = join(ROOT, "demo-output");
const FILE = join(ROOT, "testdata/out/02-restatement/audio.mp3");
const MEETING_DATE = "2026-12-08";
const VIEWPORT = { width: 1440, height: 900 };

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: VIEWPORT,
  deviceScaleFactor: 2,
  locale: "ja-JP",
  timezoneId: "Asia/Tokyo",
  recordVideo: { dir: OUT, size: VIEWPORT },
});
const page = await context.newPage();
const shot = (name: string) => page.screenshot({ path: join(OUT, `${name}.png`) });
const pause = (ms: number) => page.waitForTimeout(ms);

await page.goto("http://localhost:3000/");
await page.getByRole("heading", { level: 1 }).waitFor();
await pause(1200);
await shot("01-upload");

await page.getByLabel("ファイルを選ぶ").setInputFiles(FILE);
await page.getByLabel("会議の日付").fill(MEETING_DATE);
await page.getByLabel("用語・参加者のメモ").fill("株式会社サンプル物産の佐々木さん、中村さん");
await page.getByLabel("Googleカレンダーに期限を登録する").uncheck();
await page.getByLabel("担当者にメールで通知する").uncheck();
await pause(1200);
await shot("02-file-selected");
await page.getByRole("button", { name: "議事録を作る" }).click();

await page.getByRole("heading", { name: "議事録を作っています" }).waitFor();
await page.getByText("会議の種類を判定する").waitFor();
await pause(8000);
await shot("03-progress");

await page.getByRole("heading", { name: "確認して、登録します" }).waitFor({ timeout: 300_000 });
await pause(1500);
await shot("04-review");

// 未定のものを1つ直す（朱の印が消え、プレビューが変わるところを見せる）。担当者が未定ならメンバーを選び、なければ期限を入れる
const undecidedAssignee = page.locator("select").filter({ has: page.locator("option:checked", { hasText: /^未定$/ }) });
const dateInputs = await page.locator('input[type="date"]').all();
const emptyDates = [];
for (const input of dateInputs) if ((await input.inputValue()) === "") emptyDates.push(input);
if (await undecidedAssignee.count()) {
  const select = undecidedAssignee.first();
  await select.scrollIntoViewIfNeeded();
  await pause(800);
  const options = await select.locator("option").allTextContents();
  await select.selectOption(options.find((o) => o !== "未定") ?? "未定");
} else if (emptyDates.length) {
  const input = emptyDates[0]!;
  await input.scrollIntoViewIfNeeded();
  await pause(800);
  await input.fill("2026-12-18");
}
await pause(1500);
await shot("05-review-edited");

await page.getByRole("button", { name: "Googleドキュメントとタスク表に登録する" }).click();
await page.getByText("登録済み").waitFor({ timeout: 120_000 });
await pause(1500);
await shot("06-done");

await page.getByRole("link", { name: "これまでの議事録を見る" }).click();
await page.getByRole("table").waitFor({ timeout: 60_000 });
await pause(1500);
await shot("07-history");

await context.close();
await browser.close();
const video = readdirSync(OUT).find((f) => f.endsWith(".webm") && f !== "flow.webm");
if (video) renameSync(join(OUT, video), join(OUT, "flow.webm"));
console.log(`書き出しました：${OUT}`);
