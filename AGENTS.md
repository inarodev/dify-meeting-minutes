# 議事録デスク（議事録・タスク自動化）

会議の音声や文字起こしのファイルから、Difyのワークフローで議事録とToDoを作り、人が確認・修正してから、GASでGoogleドキュメントとスプレッドシートに登録するデモ。架空のWeb制作会社「SAMPLE CREATIVE」の会議を題材にしたポートフォリオ用の作成例で、デプロイせずローカルで動かす。

## 最初に読むもの

計画やコードを書く前に、必ず全部読む。会話が要約されて中身が手元にないときは、もう一度読む。

- どの案件でも：`docs/typescript.md`、`docs/markup.md`、`docs/tailwind.md`
- Next.jsの案件：`docs/nextjs.md`、`docs/react.md`
- Astroの案件：`docs/astro.md`（Reactの部品を使うときは`docs/react.md`も）
- 資料：`docs/specification.md`（仕様）、`docs/design.md`（見た目の決まり）、`docs/dify-setup.md`（Difyの設定手順）、`docs/gas-setup.md`（GASの設定手順）

資料とルールが食い違うときは、資料を優先する。

## コマンド

- 開発：`npm run dev`
- 整形：`npm run format`
- 確認：`npm run lint`、`npm run typecheck`、`npm run build`、`npm test`
- 開発サーバーを動かして確認：`npm run test:e2e`

ないコマンドは、`docs/nextjs.md`か`docs/astro.md`の「土台」を見て最初に足す。

## 作業のルール

- 新しいファイルを作る前に、似た部品や関数がないか探す
- ライブラリの追加（ルールに出てくるものは除く）、階層の変更、頼まれていないリファクタリングは、始める前にユーザーに聞く
- 既存の書き方とルールが食い違うときは、勝手に統一せず、ユーザーに聞く
- ルールどおりに書くとエラーになるときは、入っている版の公式ドキュメントに合わせて直し、完了の報告で伝える
- パッケージはnpmで入れる。pnpm・yarn・bunは使わない
- 終わったら「整形」を実行し、「確認」のコマンドをすべて通す

## Gitと点検

- 作業は`develop`ブランチで行う（なければ`main`から作る）。`main`には直接コミットしない。案件でブランチの決まりがあるときは、そちらに従う
- リポジトリやコミットがまだないときは、土台を作る前に`git init -b main`し、ルールと資料だけを`chore: ルールと資料を追加`で`main`にコミットしてから`develop`を作る（`main`への直接のコミットは、この1回だけ）
- 部品やセクションが1つできるごとに、「整形」と`lint`・`typecheck`を通してコミットし、それから次を書く。まとめて書いて、あとで分けない
- コミットメッセージは「種類: 内容」の1行で、内容は日本語で書く（`feat: お知らせ一覧を追加`）。種類は`feat`・`fix`・`style`・`refactor`・`docs`・`chore`から選ぶ
- ページが1つできるごとに、「最初に読むもの」の`docs/`を開いて読み直し（覚えていても省かない）、そのページのコードがルールどおりかを点検して、違う所を直す。送信完了や404のような小さいページは、次のページとまとめてよい
- サブエージェントが使えるなら、`docs/`を全部読んでから点検するように伝えて、点検を任せる
- pushと`main`へのマージは、頼まれたときだけ行う

## コードの置き方

- コードは必ずTypeScriptで書く（`.ts`・`.tsx`・`.astro`）。`.js`・`.jsx`は作らない。例外は、ツールが求める設定ファイル（`eslint.config.mjs`など）だけ
- コードは`src/`の中に置く。外に置くのは、設定ファイル、`public/`、`.env`だけ
- フォルダは、必要になったものだけ作る

## このプロジェクトだけの決まり

- Difyを試すためのデモなので、厳密さより動くことを優先する。ルールとの細かい違いは、動きに困らなければ直さない
- UIライブラリ：shadcn/ui（Base UI版）。入れ方・寸法・色は`docs/design.md`に従う。`docs/design.md`の一覧のほかに、`checkbox`・`table`・`collapsible`・`spinner`も使う。`src/components/ui/`のshadcn/uiの部品は公式の書き方のまま残し、`docs/`の書き方のルールに合わせて書き換えない
- 履歴が0件のときの文は「まだ登録された議事録はありません」にする（「該当する〇〇はありません」にしない）
- デザインのデータはない。`docs/design.md`と今の見た目を正とし、変えるときは報告する。セクションに英語の見出しは付けない（404とエラーのページには付ける）
- デプロイせず、ローカルで動かす。公開するURLがないので、`metadataBase`・`alternates.canonical`・`openGraph`・`twitter`・JSON-LD・`sitemap.ts`・`robots.ts`は置かず、全ページをnoindexにする。フッターに載せる内容がないので、`<footer>`も置かない
- 議事録を作る画面は、1ページの中で「ファイルを選ぶ → AIが作る → 確認・修正 → 登録」と進む。ページの幅と左右の余白は、ページの`Container`が持ち（この画面は段階で幅が変わるので、`MinutesApp`が持つ）、画面の中の見出し（`h2`）のあるまとまりは`Section`（`Container`を持たない）にする
- 登録の完了は、別のページにせず同じ画面の中で出す。そのため`registerMinutesAction`は、成功したときに結果（ドキュメントのURLと件数）も返す（`src/types/action-state.ts`の`RegisterActionState`）
- 確認・修正の画面で直した議事録は、項目が多く入れ子なので、JSONにしてhiddenの入力欄で送る
- 議事録の作成（`src/app/api/minutes/route.ts`）は、Difyの進み具合を流しながら返すので、Server ActionsではなくRoute Handlerにする
- 議事録を作る画面は、手順の状態を画面全体で持つので、`"use client"`は`MinutesApp`にだけ付け、その下の部品には付けない（`ui/`のshadcn/uiの部品に、はじめから付いているものは残す）
- GASから読むデータ（会議一覧とメンバー表）は、失敗を覚えさせないよう、`"use cache"`をGASを呼ぶ中の関数（`fetchXxx`）に付け、外の関数（`getXxx`）で失敗を受け止めて、画面に出す文にする
- 議事録のMarkdownの組み立ては、`dify/code/assemble.js`と`src/lib/minutes.ts`の2か所にある（画面で直したあとに作り直すため）。片方を変えたら、もう片方も同じに直す（同じになることを`src/lib/minutes.test.ts`で確かめている）
- `dify/`には、Difyに読み込ませるものだけを置く（プロンプト、議事録のテンプレート、コードノードのJavaScript、生成したDSL）。コードノードはDifyがJavaScriptしか動かせないので`.js`のままにする。整形すると中身が変わり、Difyへの読み込み直しが要るので、`dify/`は整形しない
- `dify/prompts/`・`dify/templates/`・`dify/code/`・`src/dify/`を変えたら`npm run build:dify`でDSLを作り直し、Difyへの読み込み直しが要ることを報告する
- `gas/`には、GASに送るコードだけを置く。GASで動かすので`.js`のままにし、整形しない。変えたら`npm run gas:push`が要ることを報告する（claspのログインとGoogleの承認は本人が行う）。`gas/members.js`は`src/data/members.json`から`npm run build:gas`で作る
- `src/scripts/`は、Node.jsで直接動かす（`node --import ./src/scripts/module-hooks.ts`で`@/`を読めるようにする）。`npm run`のコマンドから呼ぶ
- `testdata/scenarios/`は、評価に使う会議の台本と正解データ（コードではないので`src/`の外に置く）
- リポジトリは公開する。シークレットと実在の個人情報を入れない。ダミーのメールアドレスは`example.com`にする
- 本物の会議のデータは使わない（無料枠のGeminiは、入力が学習に使われることがある）。テストとデモは、`testdata/scenarios/`の架空の会議だけで行う

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
