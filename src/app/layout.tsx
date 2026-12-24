import type { Metadata } from "next";
import { BIZ_UDPGothic } from "next/font/google";
import Link from "next/link";
import { NavLink } from "@/app/nav-link";
import "@/app/globals.css";

// 業務の書類に合わせて、読みやすさを重視したユニバーサルデザインの書体にする。
// subsetsのlatinは、最初に読み込んでおく（preload）英数字の分。日本語は使う文字の範囲だけを読み込む
const bizUd = BIZ_UDPGothic({
  weight: ["400", "700"],
  subsets: ["latin"],
  variable: "--font-biz-ud",
  display: "swap",
});

export const metadata: Metadata = {
  title: "議事録デスク｜議事録・タスク自動化",
  description:
    "会議のファイルから議事録とToDoを作り、Googleドキュメントとスプレッドシートに登録する（ポートフォリオ用の作成例）",
  // 手元で動かすデモなので、検索エンジンに載せない
  robots: { index: false, follow: false },
};

// LayoutProps<"/">はNext.jsが自動で作る型。childrenなどの型を自分で書かなくてよい
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ja" className={bizUd.variable}>
      <body className="min-h-dvh font-sans text-[15px] leading-relaxed">
        <header className="border-b border-line bg-surface">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 px-5">
            <Link href="/" className="flex items-baseline gap-3 py-3">
              <span className="text-lg font-bold tracking-wider">
                議事録デスク
              </span>
              <span className="text-xs text-ink-soft">
                SAMPLE CREATIVE（架空の会社）
              </span>
            </Link>
            <nav className="flex gap-6" aria-label="メニュー">
              <NavLink href="/">議事録を作る</NavLink>
              <NavLink href="/history">これまでの議事録</NavLink>
            </nav>
          </div>
        </header>
        {/* 仕様書：本物の会議は無料枠のGeminiに流さない */}
        <p className="border-b border-line bg-kraft/60 px-5 py-2 text-center text-sm text-ink-soft">
          デモです。架空の会議のファイルだけを使ってください（AIは無料枠のGeminiで、入力が学習に使われることがあります）
        </p>
        <main className="mx-auto max-w-6xl px-5 py-8">{children}</main>
      </body>
    </html>
  );
}
