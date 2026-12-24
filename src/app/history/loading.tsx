// 会議一覧はGASから読むので、届くまで数秒かかる。そのあいだ、見出しと読み込み中の表示を先に出す
export default function Loading() {
  return (
    <section aria-labelledby="history-title" aria-busy="true">
      <h1 id="history-title" className="text-2xl font-bold">
        これまでの議事録
      </h1>
      <p className="mt-2 text-ink-soft">
        スプレッドシートの会議一覧を読み込んでいます…
      </p>
      <div className="mt-6 space-y-3" aria-hidden>
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-12 animate-pulse rounded-md bg-line/60" />
        ))}
      </div>
    </section>
  );
}
