import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

/** 登録する前に、人が確かめることの件数 */
export function ReviewNotice({
  undecidedCount,
  reviewCount,
}: {
  /** 担当者か期限が決まっていないToDoの数 */
  undecidedCount: number;
  /** 議事録の「確認が必要な事項」の数（未定のToDoと、結論が出なかった話題） */
  reviewCount: number;
}) {
  const reviewNote = `議事録の「確認が必要な事項」は${reviewCount}件です。`;

  if (undecidedCount === 0) {
    return (
      <Alert variant="info" role="status">
        <AlertTitle>すべてのToDoに担当者と期限があります</AlertTitle>
        <AlertDescription>{reviewNote}</AlertDescription>
      </Alert>
    );
  }

  return (
    <Alert variant="warning" role="status">
      <AlertTitle>
        担当者か期限が決まっていないToDoが{undecidedCount}件あります
      </AlertTitle>
      <AlertDescription>
        わかる範囲で決めてください。未定のまま登録して、あとでタスク表で直すこともできます。
        {reviewNote}
      </AlertDescription>
    </Alert>
  );
}
