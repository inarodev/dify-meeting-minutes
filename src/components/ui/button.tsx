import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const VARIANTS = {
  primary:
    "bg-primary font-bold text-primary-foreground hover:bg-primary-strong disabled:cursor-not-allowed disabled:bg-input",
  secondary: "border border-primary font-bold text-primary hover:bg-accent",
  outline: "border border-input text-sm hover:bg-background",
  dashed: "border border-dashed border-input text-sm hover:bg-card",
  ghost:
    "text-sm text-muted-foreground hover:bg-background hover:text-foreground",
  link: "text-primary underline underline-offset-4",
};

const SIZES = {
  md: "rounded-md px-5 py-3",
  sm: "rounded-md px-4 py-2",
  xs: "rounded-md px-2 py-1",
  inline: "",
};

type Style = { variant?: keyof typeof VARIANTS; size?: keyof typeof SIZES };

function styleOf({ variant = "primary", size = "md" }: Style): string {
  return cn(VARIANTS[variant], SIZES[size]);
}

type ButtonProps = ComponentProps<"button"> & Style;

export function Button({
  variant,
  size,
  type = "button",
  className,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(styleOf({ variant, size }), className)}
      {...props}
    />
  );
}

type ButtonLabelProps = ComponentProps<"label"> & Style;

/** ファイルの選択など、隠した入力欄を開くラベルをボタンの見た目にする */
export function ButtonLabel({
  variant,
  size,
  className,
  ...props
}: ButtonLabelProps) {
  return (
    <label
      className={cn(
        "inline-block cursor-pointer",
        styleOf({ variant, size }),
        className,
      )}
      {...props}
    />
  );
}
