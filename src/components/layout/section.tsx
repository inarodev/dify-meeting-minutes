import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type Props = {
  id: string;
  title: string;
  // 見出しの右に添える短い説明（件数など）
  note?: string;
  className?: string;
  children: ReactNode;
};

/** 画面の中の、見出し（h2）のあるまとまり。ページの幅と左右の余白は、共通レイアウトのContainerが持つ */
export function Section({ id, title, note, className, children }: Props) {
  const headingId = `${id}-heading`;

  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className={cn("flex flex-col gap-3", className)}
    >
      <div className="flex items-baseline justify-between gap-4">
        <h2 id={headingId} className="font-bold">
          {title}
        </h2>
        {note && <span className="text-sm text-muted-foreground">{note}</span>}
      </div>
      {children}
    </section>
  );
}
