// HTMLを差し込まず、Reactの要素として組み立てる（本文に何が書かれていても安全なため）
import { parseMarkdown } from "@/lib/markdown-blocks";
import type { Block, Inline } from "@/types/markdown-blocks";
import { UNDECIDED } from "@/schemas/minutes";

function Inlines({ parts }: { parts: Inline[] }) {
  return parts.map((p, i) =>
    p.bold ? <strong key={i}>{p.text}</strong> : <span key={i}>{p.text}</span>,
  );
}

function Heading({ level, text }: { level: number; text: string }) {
  // 議事録は「Googleドキュメントに保存する議事録」（h2）の中に出すので、「#」をh3にする
  if (level === 1) {
    return <h3 className="text-base font-semibold">{text}</h3>;
  }
  if (level === 2) {
    return (
      <h4 className="border-l-4 border-primary pt-2 pl-3 font-semibold">
        {text}
      </h4>
    );
  }
  return <h5 className="pt-1 font-semibold text-muted-foreground">{text}</h5>;
}

function BlockView({ block }: { block: Block }) {
  switch (block.type) {
    case "heading":
      return <Heading level={block.level} text={block.text} />;
    case "list":
      return (
        <ul className="list-disc pl-6">
          {block.items.map((item, j) => (
            <li key={j}>
              <Inlines parts={item} />
            </li>
          ))}
        </ul>
      );
    case "table":
      return (
        <div tabIndex={0} className="overflow-x-auto">
          <table className="w-full border-collapse bg-card text-sm">
            <thead>
              <tr>
                {block.header.map((h, j) => (
                  <th
                    key={j}
                    scope="col"
                    className="border border-border bg-background px-2 py-1 text-left font-semibold whitespace-nowrap"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, j) => (
                <tr key={j}>
                  {row.map((c, k) => (
                    <td
                      key={k}
                      className="border border-border px-2 py-1 align-top tabular-nums"
                    >
                      {c === UNDECIDED ? (
                        <span className="font-semibold text-warning-foreground">
                          {c}
                        </span>
                      ) : (
                        c
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "code":
      return (
        <pre
          tabIndex={0}
          className="max-h-80 overflow-auto rounded-sm border border-border bg-background p-3 text-sm whitespace-pre-wrap"
        >
          {block.text}
        </pre>
      );
    case "paragraph":
      return (
        <p className="whitespace-pre-line">
          <Inlines parts={block.inlines} />
        </p>
      );
  }
}

export function MarkdownView({ markdown }: { markdown: string }) {
  return (
    <div className="flex flex-col gap-4">
      {parseMarkdown(markdown).map((block, i) => (
        <BlockView key={i} block={block} />
      ))}
    </div>
  );
}
