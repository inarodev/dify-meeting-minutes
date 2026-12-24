import { TextLink } from "@/components/ui/text-link";

type Props = { title: string; titleEn: string };

/** 404とエラーのページ */
export function PageMessage({ title, titleEn }: Props) {
  return (
    <div className="flex flex-col items-center gap-8 py-20 text-center">
      <hgroup className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold">{title}</h1>
        <p lang="en" className="text-sm text-muted-foreground uppercase">
          {titleEn}
        </p>
      </hgroup>
      <TextLink href="/">トップへ戻る</TextLink>
    </div>
  );
}
