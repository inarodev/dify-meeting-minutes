import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

// はんこのような、角の丸い四角の枠の印。朱は未定・要確認、緑は登録済み
const VARIANTS = {
  warning: "border-warning text-warning-foreground",
  primary: "border-primary text-primary",
};

type Props = ComponentProps<"span"> & { variant?: keyof typeof VARIANTS };

export function Stamp({ variant = "warning", className, ...props }: Props) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded border-2 px-1.5 text-xs/6 font-bold tracking-[0.08em] whitespace-nowrap",
        VARIANTS[variant],
        className,
      )}
      {...props}
    />
  );
}
