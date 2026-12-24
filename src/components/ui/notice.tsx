import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const VARIANTS = {
  info: "border-border bg-card",
  success: "border-primary bg-accent",
  warning: "border-warning bg-warning-muted",
  error: "border-warning bg-warning-muted text-destructive",
};

type Props = ComponentProps<"p"> & { variant?: keyof typeof VARIANTS };

export function Notice({ variant = "info", className, ...props }: Props) {
  return (
    <p
      className={cn(
        "rounded-md border px-4 py-3 text-sm",
        VARIANTS[variant],
        className,
      )}
      {...props}
    />
  );
}
