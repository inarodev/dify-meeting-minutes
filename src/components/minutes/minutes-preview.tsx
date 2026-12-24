import { MarkdownView } from "@/components/minutes/markdown-view";
import { Section } from "@/components/layout/section";
import { Card } from "@/components/ui/card";

type Props = { markdown: string; reviewCount: number; transcript: string };

export function MinutesPreview({ markdown, reviewCount, transcript }: Props) {
  return (
    <Section
      id="preview"
      title="Googleドキュメントに保存する議事録"
      note={`確認が必要な事項 ${reviewCount}件`}
      className="md:sticky md:top-6 md:self-start"
    >
      {/* スクロールする枠は、キーボードでも中を動かせるようにフォーカスできるようにする */}
      <Card
        tabIndex={0}
        role="region"
        aria-label="議事録のプレビュー"
        className="max-h-[calc(100dvh-8rem)] overflow-y-auto p-6 shadow-sm"
      >
        <MarkdownView markdown={markdown} />
      </Card>
      <details>
        <summary className="cursor-pointer text-sm text-primary underline underline-offset-4">
          書き起こし・取り出した本文
        </summary>
        <div className="pt-2">
          <pre
            tabIndex={0}
            aria-label="書き起こし・取り出した本文"
            className="max-h-96 overflow-auto rounded-md border border-border bg-card p-4 text-sm/7 whitespace-pre-wrap"
          >
            {transcript}
          </pre>
        </div>
      </details>
    </Section>
  );
}
