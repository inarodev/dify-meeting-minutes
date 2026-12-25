import { ChevronDownIcon } from "lucide-react";
import { Section } from "@/components/layout/section";
import { MarkdownView } from "@/components/minutes/markdown-view";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

export function MinutesPreview({
  markdown,
  transcript,
}: {
  markdown: string;
  transcript: string;
}) {
  return (
    <Section id="preview" title="Googleドキュメントに保存する議事録">
      <Card>
        <CardContent className="text-base">
          <MarkdownView markdown={markdown} />
        </CardContent>
      </Card>
      <Collapsible className="flex flex-col gap-2">
        <CollapsibleTrigger
          render={<Button variant="outline" className="self-start" />}
        >
          書き起こし・取り出した本文
          <ChevronDownIcon
            aria-hidden="true"
            data-icon="inline-end"
            className="transition-transform group-data-panel-open/button:rotate-180"
          />
        </CollapsibleTrigger>
        {/* 閉じていても、ブラウザのページ内検索で見つかるようにする */}
        <CollapsibleContent hiddenUntilFound>
          {/* スクロールする枠は、キーボードでも中を動かせるようにフォーカスできるようにする */}
          <pre
            tabIndex={0}
            aria-label="書き起こし・取り出した本文"
            className="max-h-96 overflow-auto rounded-xl border border-border bg-card p-5 text-sm whitespace-pre-wrap"
          >
            {transcript}
          </pre>
        </CollapsibleContent>
      </Collapsible>
    </Section>
  );
}
