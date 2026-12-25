// 紹介用の素材を作る：画面を実際に操作し、本物のDifyで議事録を作って登録するまでを録画し、スクリーンショットを撮る。
// 実行：npm run dev を起動しておき、npm run demo:capture（3000番以外で動かしているときは、PORT=3200のように付ける）
//   別の台本で撮る：npm run demo:capture -- 05-vague-assignee
//   確認の画面までで止める（登録しない）：npm run demo:capture -- 05-vague-assignee --review-only
//   音声ではなく文字起こしのファイルで撮る：--file transcript.txt
// 書き出し先：demo-output/（スクリーンショットと、録画のwebm）。台本を指定したときはdemo-output/<台本>/
// 登録はカレンダーとメールのオプションを外して行う（予定とメールを増やさないため）
import { mkdirSync, readdirSync, renameSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { loadPeople, loadScenario } from "@/scripts/testdata/scenario";

const ROOT = join(import.meta.dirname, "../../..");
const args = process.argv.slice(2);
const SCENARIO =
  args.find((a, i) => !a.startsWith("--") && args[i - 1] !== "--file") ??
  "02-restatement";
const REVIEW_ONLY = args.includes("--review-only");
const fileArg = args.indexOf("--file");
const FILE_NAME =
  (fileArg === -1 ? undefined : args[fileArg + 1]) ?? "audio.mp3";
const OUT = join(
  ROOT,
  "demo-output",
  SCENARIO === "02-restatement" ? "" : SCENARIO,
);
const FILE = join(ROOT, `testdata/out/${SCENARIO}/${FILE_NAME}`);
const scenario = loadScenario(SCENARIO);
const MEETING_DATE = scenario.held_at.slice(0, 10);
// 用語・参加者のメモ：社外の人が出る会議だけ書く（自社名はサーバーが足す）
const people = loadPeople();
const outside = people.guests.filter((g) => scenario.speakers.includes(g.call));
const GLOSSARY = outside.length
  ? `${(outside[0].company ?? "").replace(/（.*?）/g, "")}の${outside.map((g) => `${g.call}さん`).join("、")}`
  : "";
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
const shot = (name: string) =>
  page.screenshot({ path: join(OUT, `${name}.png`) });
const pause = (ms: number) => page.waitForTimeout(ms);
/** 見出しが画面の上に来るまで、録画で目で追えるようになめらかにスクロールする */
async function scrollToHeading(name: RegExp | string) {
  await page.getByRole("heading", { name }).evaluate((el) =>
    window.scrollTo({
      top: el.getBoundingClientRect().top + window.scrollY - 24,
      behavior: "smooth",
    }),
  );
  await pause(1200);
}

await page.goto(`http://localhost:${process.env.PORT ?? "3000"}/`);
await page.getByRole("heading", { level: 1 }).waitFor();
await pause(1200);
await shot("01-upload");

await page.getByLabel("ファイルを選ぶ").setInputFiles(FILE);
await page.getByLabel("会議の日付").fill(MEETING_DATE);
if (GLOSSARY) await page.getByLabel("用語・参加者のメモ").fill(GLOSSARY);
await page
  .getByRole("checkbox", { name: "Googleカレンダーに期限を登録する" })
  .uncheck();
await page
  .getByRole("checkbox", { name: "担当者にメールで通知する" })
  .uncheck();
await pause(1200);
await shot("02-file-selected");
await page.getByRole("button", { name: "議事録を作る" }).click();

await page.getByRole("heading", { name: "議事録を作っています" }).waitFor();
await page.getByText("会議の種類を判定する").waitFor();
await pause(8000);
await shot("03-progress");

await page
  .getByRole("heading", { name: "確認して、登録します" })
  .waitFor({ timeout: 300_000 });
await pause(1500);
await shot("04-review");
// ToDoの一覧（未定の札）が見える位置までスクロールして撮る
await scrollToHeading(/^ToDo（/);
await shot("04b-review-todos");

// 未定のものを1つ直す（札が消え、右の欄の件数が変わるところを見せる）。担当者が未定ならメンバーを選び、なければ期限を入れる
const undecidedAssignee = page
  .locator("select")
  .filter({ has: page.locator("option:checked", { hasText: /^未定$/ }) });
const dateInputs = await page.locator('input[type="date"]').all();
const emptyDates = [];
for (const input of dateInputs)
  if ((await input.inputValue()) === "") emptyDates.push(input);
if (await undecidedAssignee.count()) {
  const select = undecidedAssignee.first();
  await select.scrollIntoViewIfNeeded();
  await pause(800);
  const options = await select.locator("option").allTextContents();
  await select.selectOption(options.find((o) => o !== "未定") ?? "未定");
} else if (emptyDates.length) {
  const input = emptyDates[0];
  await input.scrollIntoViewIfNeeded();
  await pause(800);
  await input.fill("2026-12-18");
}
await pause(1500);
await shot("05-review-edited");

// できあがった議事録（Googleドキュメントに保存する内容）を見せる
await scrollToHeading("Googleドキュメントに保存する議事録");
await pause(1800);
await shot("05b-review-preview");

if (REVIEW_ONLY) {
  await context.close();
  await browser.close();
  console.log(`書き出しました（確認の画面まで）：${OUT}`);
  process.exit(0);
}

await page
  .getByRole("button", { name: "Googleドキュメントとタスク表に登録する" })
  .click();
await page.getByText("登録済み").waitFor({ timeout: 120_000 });
await pause(1500);
await shot("06-done");

await page.getByRole("link", { name: "これまでの議事録を見る" }).click();
await page.getByRole("table").waitFor({ timeout: 60_000 });
await pause(1500);
await shot("07-history");

await context.close();
await browser.close();
const video = readdirSync(OUT).find(
  (f) => f.endsWith(".webm") && f !== "flow.webm",
);
if (video) renameSync(join(OUT, video), join(OUT, "flow.webm"));
console.log(`書き出しました：${OUT}`);
