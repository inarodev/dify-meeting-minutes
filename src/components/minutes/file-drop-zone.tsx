import { useId, useState } from "react";
import { ButtonLabel } from "@/components/ui/button";
import { formatOf } from "@/lib/file-formats";
import { ACCEPT } from "@/lib/upload-check";
import { cn } from "@/lib/utils";

type Props = {
  file: File | null;
  invalid: boolean;
  describedBy: string;
  onChoose: (file: File | undefined) => void;
};

function sizeLabel(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)}MB`;
  return `${Math.max(1, Math.round(bytes / 1024))}KB`;
}

/** ドラッグ＆ドロップの枠。クリックやキーボードでも選べるよう、中身はファイル選択のラベルにする */
export function FileDropZone({ file, invalid, describedBy, onChoose }: Props) {
  const [isDragging, setIsDragging] = useState(false);
  const inputId = useId();

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        onChoose(e.dataTransfer.files[0]);
      }}
      className={cn(
        // ファイルの入力欄は隠しているので、キーボードで移ったときは枠にフォーカスの線を出す
        "rounded-lg border-2 border-dashed p-8 text-center transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary",
        isDragging ? "border-primary bg-accent" : "border-input bg-card",
      )}
    >
      <input
        id={inputId}
        type="file"
        accept={ACCEPT}
        className="sr-only"
        aria-invalid={invalid}
        aria-describedby={describedBy}
        onChange={(e) => onChoose(e.target.files?.[0])}
      />
      {file ? (
        <div className="flex flex-col items-center gap-2">
          <p className="text-sm text-muted-foreground">選んだファイル</p>
          <p className="text-lg font-bold break-all">{file.name}</p>
          <p className="text-sm text-muted-foreground tabular-nums">
            {formatOf(file.name)?.label}・{sizeLabel(file.size)}
          </p>
          <ButtonLabel
            htmlFor={inputId}
            variant="link"
            size="inline"
            className="text-sm"
          >
            別のファイルを選ぶ
          </ButtonLabel>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3">
          <p className="text-lg font-bold">ここにファイルをドラッグ</p>
          <p className="text-sm text-muted-foreground">または</p>
          <ButtonLabel htmlFor={inputId} variant="secondary" size="sm">
            ファイルを選ぶ
          </ButtonLabel>
        </div>
      )}
    </div>
  );
}
