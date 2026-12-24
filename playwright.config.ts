import { defineConfig, devices } from "@playwright/test";

// E2Eテストとアクセシビリティのテストの設定。実行：npm run test:e2e
// Difyへの実行（/api/minutes）は、テストの中で決まった結果に差し替える（無料枠の回数を使わず、毎回同じ結果で確かめるため）。
// 「登録する」は押さない（本物のスプレッドシートに書き込むため）
export default defineConfig({
  testDir: "./src/tests/e2e",
  fullyParallel: true,
  // 失敗をやり直しで隠さない
  retries: 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://localhost:3000",
    locale: "ja-JP",
    timezoneId: "Asia/Tokyo",
    // 失敗したときに、操作の記録（トレース）とスクリーンショットを残す
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  // 開発サーバー（npm run dev）がすでに動いていれば、それを使う
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: true,
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    // スマホの幅（390px）
    { name: "mobile", use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } } },
  ],
});
