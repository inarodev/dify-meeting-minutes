"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** ヘッダーのメニュー。いまのページには下線を引き、読み上げでも「現在のページ」と伝える */
export function NavLink({
  href,
  children,
}: {
  href: "/" | "/history";
  children: React.ReactNode;
}) {
  const current = usePathname() === href;
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className={`border-b-2 py-3 text-sm ${current ? "border-pine font-bold text-pine" : "border-transparent text-ink-soft hover:text-ink"}`}
    >
      {children}
    </Link>
  );
}
