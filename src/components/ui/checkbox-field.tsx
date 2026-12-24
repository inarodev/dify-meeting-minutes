import { type ComponentProps, useId } from "react";

type Props = Omit<ComponentProps<"input">, "id" | "type" | "className"> & {
  label: string;
};

export function CheckboxField({ label, ...props }: Props) {
  const id = useId();

  return (
    <div className="flex gap-2">
      {/* 1行目の文字の高さの中央に、チェックボックスをそろえる */}
      <span className="flex h-lh items-center">
        <input
          id={id}
          type="checkbox"
          className="size-4 accent-primary"
          {...props}
        />
      </span>
      <label htmlFor={id}>{label}</label>
    </div>
  );
}
