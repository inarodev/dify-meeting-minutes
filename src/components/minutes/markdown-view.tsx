// HTMLを差し込まず、Reactの要素として組み立てる（本文に何が書かれていても安全なため）
import { type Block, type Inline, parseMarkdown } from "@/lib/markdown-blocks";
import { UNDECIDED } from "@/schemas/minutes";

function Inlines({ parts }: { parts: Inline[] }) {
  return parts.map((p, i) =>
    p.bold ? <strong key={i}>{p.text}</strong> : <span key={i}>{p.text}</span>,
  );
}

function Heading({ level, text }: { level: number; text: string }) {
  // 議事録の「#」はページの中ではh2から始める（h1は画面の見出し）
  if (level === 1) {
    return <h2 className="text-xl/snug font-bold">{text}</h2>;
  }
  if (level === 2) {
    return (
      <h3 className="border-l-4 border-primary pt-2 pl-3 font-bold">{text}</h3>
    );
  }
  return <h4 className="pt-1 font-bold text-muted-foreground">{text}</h4>;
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
          <table className="w-full border-collapse bg-card text-sm/6">
            <thead>
              <tr>
                {block.header.map((h, j) => (
                  <th
                    key={j}
                    scope="col"
                    className="border border-border bg-background px-2 py-1 text-left font-bold whitespace-nowrap"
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
                        <span className="font-bold text-warning-foreground">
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
          className="max-h-80 overflow-auto rounded border border-border bg-background p-3 text-sm/6 whitespace-pre-wrap"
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
    <div className="flex flex-col gap-4 leading-8">
      {parseMarkdown(markdown).map((block, i) => (
        <BlockView key={i} block={block} />
      ))}
    </div>
  );
}
