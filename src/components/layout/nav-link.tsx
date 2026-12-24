"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function NavLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  const isActive = usePathname() === href;

  return (
    <Link
      href={href}
      aria-current={isActive ? "page" : undefined}
      className={cn(
        "block border-b-2 border-transparent py-3 text-sm text-muted-foreground hover:text-foreground",
        isActive && "border-primary font-bold text-primary hover:text-primary",
      )}
    >
      {children}
    </Link>
  );
}
