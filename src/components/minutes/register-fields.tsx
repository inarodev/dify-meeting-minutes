import { RegisterOptionsField } from "@/components/minutes/register-options-field";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import type { MinutesDraft, RegisterOptions } from "@/schemas/minutes";

type Props = {
  draft: MinutesDraft;
  sourceFile: string;
  options: RegisterOptions;
  gasReady: boolean;
  error?: string;
  isPending: boolean;
  onOptionsChange: (options: RegisterOptions) => void;
  onDiscard: () => void;
};

/** 「登録する」のフォームの中身 */
export function RegisterFields({
  draft,
  sourceFile,
  options,
  gasReady,
  error,
  isPending,
  onOptionsChange,
  onDiscard,
}: Props) {
  return (
    <>
      {/* 画面で直した議事録は、項目が多く入れ子なので、JSONにして送る */}
      <input type="hidden" name="draft" value={JSON.stringify(draft)} />
      <input type="hidden" name="source_file" value={sourceFile} />
      <RegisterOptionsField options={options} onChange={onOptionsChange} />
      {error && (
        <Notice variant="error" role="alert">
          {error}
        </Notice>
      )}
      {!gasReady && (
        <p className="text-sm text-destructive">
          GASの設定が済んでいないため、まだ登録できません（docs/gas-setup.md）
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={!gasReady || isPending}>
          {isPending
            ? "登録しています…"
            : "Googleドキュメントとタスク表に登録する"}
        </Button>
        <Button variant="ghost" size="sm" onClick={onDiscard}>
          登録せずに最初に戻る
        </Button>
      </div>
    </>
  );
}
