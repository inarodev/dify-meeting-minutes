// メンバー表を読むあいだ（GASから読むときは数秒かかる）、読み込み中の表示を先に出す
export default function Loading() {
  return (
    <div aria-busy="true">
      <p className="text-ink-soft">読み込んでいます…</p>
      <div
        className="mt-6 h-64 animate-pulse rounded-lg bg-line/60"
        aria-hidden
      />
    </div>
  );
}
