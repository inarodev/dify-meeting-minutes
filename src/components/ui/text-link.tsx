import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const STYLE = "text-primary underline underline-offset-4";

export function TextLink({ className, ...props }: ComponentProps<typeof Link>) {
  return <Link className={cn(STYLE, className)} {...props} />;
}

type ExternalLinkProps = Omit<ComponentProps<"a">, "target" | "rel"> & {
  // 読み上げで、何を開くリンクかを足す（「開く」だけでは何のリンクかわからないときなど）
  srLabel?: string;
};

/** 新しいタブで開くリンク。読み上げでも新しいタブだと伝える */
export function ExternalLink({
  srLabel,
  className,
  children,
  ...props
}: ExternalLinkProps) {
  return (
    <a
      target="_blank"
      rel="noreferrer"
      className={cn(STYLE, className)}
      {...props}
    >
      {children}
      <span className="sr-only">
        （{srLabel ? `${srLabel}、` : ""}新しいタブで開きます）
      </span>
    </a>
  );
}
