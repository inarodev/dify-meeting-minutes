import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type Props = {
  items: { term: string; detail: ReactNode }[];
  id?: string;
  className?: string;
};

export function DescriptionList({ items, id, className }: Props) {
  return (
    <dl
      id={id}
      className={cn(
        "grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm",
        className,
      )}
    >
      {items.map(({ term, detail }) => (
        <div key={term} className="contents">
          <dt className="font-semibold text-muted-foreground">{term}</dt>
          <dd>{detail}</dd>
        </div>
      ))}
    </dl>
  );
}
