import Link from "next/link";
import { Container } from "@/components/layout/container";
import { NavLink } from "@/components/layout/nav-link";
import { COMPANY_LABEL, NAV, SITE_NAME } from "@/config/site";

export function SiteHeader() {
  return (
    <header>
      <div className="border-b border-border bg-card">
        <Container className="flex flex-wrap items-center gap-x-8">
          <Link href="/" className="flex items-baseline gap-3 py-3">
            <span className="text-lg font-bold tracking-wider">
              {SITE_NAME}
            </span>
            <span className="text-xs text-muted-foreground">
              {COMPANY_LABEL}
            </span>
          </Link>
          <nav aria-label="メニュー">
            <ul className="flex gap-6">
              {NAV.map(({ href, label }) => (
                <li key={href}>
                  <NavLink href={href}>{label}</NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </Container>
      </div>
      {/* 仕様書：本物の会議は無料枠のGeminiに流さない */}
      <p className="border-b border-border bg-muted/60 px-5 py-2 text-center text-sm text-muted-foreground">
        デモです。架空の会議のファイルだけを使ってください（AIは無料枠のGeminiで、入力が学習に使われることがあります）
      </p>
    </header>
  );
}
