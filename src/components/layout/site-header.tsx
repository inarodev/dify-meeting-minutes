import Link from "next/link";
import { Container } from "@/components/layout/container";
import { NavLink } from "@/components/layout/nav-link";
import { COMPANY_LABEL, NAV, SITE_NAME } from "@/config/site";

export function SiteHeader() {
  return (
    <header className="border-b border-border bg-card">
      {/* アプリのしるしの帯。緑の線の終わりに、朱の印を1つ押す */}
      <div aria-hidden="true" className="h-1 bg-primary">
        <Container className="flex h-full justify-end">
          <span className="w-12 bg-seal" />
        </Container>
      </div>
      <Container className="flex flex-wrap items-center gap-x-6 gap-y-1 py-2">
        <Link href="/" className="py-1 text-lg font-semibold">
          {SITE_NAME}
        </Link>
        {/* スマホでは名前の下に置き、入りきらない分は折り返して全部見せる */}
        <nav
          aria-label="メニュー"
          className="order-last w-full py-1 md:order-none md:w-auto"
        >
          <ul className="flex flex-wrap gap-1">
            {NAV.map(({ href, label }) => (
              <li key={href}>
                <NavLink href={href}>{label}</NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <p className="grow text-right text-xs text-muted-foreground md:text-sm">
          {COMPANY_LABEL}
        </p>
      </Container>
    </header>
  );
}
