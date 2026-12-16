import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "議事録・タスク自動化",
  description: "会議のファイルから議事録とToDoを作り、Googleドキュメントとスプレッドシートに登録する（ポートフォリオ用の作成例）",
  // 手元で動かすデモなので、検索エンジンに載せない
  robots: { index: false, follow: false },
};

// LayoutProps<"/">はNext.jsが自動で作る型。childrenなどの型を自分で書かなくてよい
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
