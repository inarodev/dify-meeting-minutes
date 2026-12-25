import { RegisterOptionsField } from "@/components/minutes/register-options-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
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
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {!gasReady && (
        <p className="text-destructive">
          GASの設定が済んでいないため、まだ登録できません（docs/gas-setup.md）
        </p>
      )}
      <div className="flex flex-col gap-3">
        {/* 横の欄は幅が狭いので、長い名前は折り返す */}
        <Button
          type="submit"
          size="lg"
          className="h-auto min-h-10 shrink px-3 py-1.5 whitespace-normal"
          disabled={!gasReady || isPending}
        >
          {isPending
            ? "登録しています…"
            : "Googleドキュメントとタスク表に登録する"}
        </Button>
        <Button variant="ghost" onClick={onDiscard}>
          登録せずに最初に戻る
        </Button>
      </div>
    </>
  );
}
