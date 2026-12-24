import { type SubmitEvent, startTransition } from "react";
import { RegisterOptionsField } from "@/components/minutes/register-options-field";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Notice } from "@/components/ui/notice";
import type { MinutesDraft, RegisterOptions } from "@/schemas/minutes";

type Props = {
  draft: MinutesDraft;
  sourceFile: string;
  options: RegisterOptions;
  gasReady: boolean;
  error?: string;
  isPending: boolean;
  formAction: (formData: FormData) => void;
  onOptionsChange: (options: RegisterOptions) => void;
  onDiscard: () => void;
};

export function RegisterForm({
  draft,
  sourceFile,
  options,
  gasReady,
  error,
  isPending,
  formAction,
  onOptionsChange,
  onDiscard,
}: Props) {
  // actionだけだと、送信が終わったときにReactがフォームを元の値に戻し、選んだオプションが消える
  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => formAction(formData));
  }

  return (
    <Card>
      <form
        action={formAction}
        onSubmit={handleSubmit}
        className="flex flex-col gap-4"
      >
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
      </form>
    </Card>
  );
}
