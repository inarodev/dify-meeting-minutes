import type { ComponentProps } from "react";

type Props = Omit<ComponentProps<"input">, "type" | "className"> & {
  label: string;
};

export function CheckboxField({ label, ...props }: Props) {
  return (
    <label className="flex gap-2">
      {/* 1行目の文字の高さの中央に、チェックボックスをそろえる */}
      <span className="flex h-lh items-center">
        <input type="checkbox" className="size-4 accent-primary" {...props} />
      </span>
      <span>{label}</span>
    </label>
  );
}
