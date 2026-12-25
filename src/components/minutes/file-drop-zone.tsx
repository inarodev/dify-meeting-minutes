import { useId, useState } from "react";
import { buttonVariants } from "@/components/ui/button";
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
        "rounded-xl border-2 border-dashed p-8 text-center transition-colors has-focus-visible:border-ring has-focus-visible:ring-3 has-focus-visible:ring-ring/70",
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
      <div className="flex flex-col items-center gap-3">
        {file ? (
          <div className="flex flex-col gap-1">
            <p className="text-sm text-muted-foreground">選んだファイル</p>
            <p className="text-lg font-semibold break-all">{file.name}</p>
            <p className="text-sm text-muted-foreground tabular-nums">
              {formatOf(file.name)?.label}・{sizeLabel(file.size)}
            </p>
          </div>
        ) : (
          <>
            <p className="text-lg font-semibold">ここにファイルをドラッグ</p>
            <p className="text-sm text-muted-foreground">または</p>
          </>
        )}
        {/* 隠した入力欄を開くラベルを、ボタンの見た目にする */}
        <label
          htmlFor={inputId}
          className={cn(
            buttonVariants({ variant: "outline", size: "lg" }),
            "cursor-pointer",
          )}
        >
          {file ? "別のファイルを選ぶ" : "ファイルを選ぶ"}
        </label>
      </div>
    </div>
  );
}
