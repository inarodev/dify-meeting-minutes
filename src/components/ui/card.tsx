import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Props = HTMLAttributes<HTMLElement> & {
  as?: "div" | "ol" | "section";
};

export function Card({ as: Tag = "div", className, ...props }: Props) {
  return (
    <Tag
      className={cn("rounded-lg border border-border bg-card p-5", className)}
      {...props}
    />
  );
}
