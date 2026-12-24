// 議事録のMarkdownの表示。HTMLを差し込まず、Reactの要素として組み立てる（本文に何が書かれていても安全なため）
import { type Inline, parseMarkdown } from "@/lib/markdown-blocks";
import { UNDECIDED } from "@/lib/minutes-result";

function Inlines({ parts }: { parts: Inline[] }) {
  return parts.map((p, i) =>
    p.bold ? <strong key={i}>{p.text}</strong> : <span key={i}>{p.text}</span>,
  );
}

export function MarkdownView({ markdown }: { markdown: string }) {
  return (
    <div className="space-y-4 text-[15px] leading-8">
      {parseMarkdown(markdown).map((block, i) => {
        switch (block.type) {
          case "heading":
            if (block.level === 1)
              return (
                <h2 key={i} className="text-xl leading-snug font-bold">
                  {block.text}
                </h2>
              );
            if (block.level === 2)
              return (
                <h3
                  key={i}
                  className="border-l-4 border-pine pt-2 pl-3 font-bold"
                >
                  {block.text}
                </h3>
              );
            return (
              <h4 key={i} className="pt-1 font-bold text-ink-soft">
                {block.text}
              </h4>
            );
          case "list":
            return (
              <ul key={i} className="list-disc space-y-0 pl-6">
                {block.items.map((item, j) => (
                  <li key={j}>
                    <Inlines parts={item} />
                  </li>
                ))}
              </ul>
            );
          case "table":
            return (
              <div key={i} tabIndex={0} className="overflow-x-auto">
                <table className="w-full border-collapse bg-surface text-sm leading-6">
                  <thead>
                    <tr>
                      {block.header.map((h, j) => (
                        <th
                          key={j}
                          scope="col"
                          className="border border-line bg-paper px-2 py-1 text-left font-bold whitespace-nowrap"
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
                            className="tabular border border-line px-2 py-1 align-top"
                          >
                            {c === UNDECIDED ? (
                              <span className="font-bold text-shu-deep">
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
                key={i}
                tabIndex={0}
                className="max-h-80 overflow-auto rounded border border-line bg-paper p-3 text-sm leading-6 whitespace-pre-wrap"
              >
                {block.text}
              </pre>
            );
          case "paragraph":
            return (
              <p key={i} className="whitespace-pre-line">
                <Inlines parts={block.inlines} />
              </p>
            );
        }
      })}
    </div>
  );
}
