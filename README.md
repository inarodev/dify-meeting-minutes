# 議事録・タスク自動化（議事録デスク）

会議の音声や文字起こしのファイルを画面にドラッグすると、Difyのワークフローが議事録とToDoを作り、人が確認・修正してから、GAS（Google Apps Script）でGoogleドキュメントとスプレッドシートに登録するデモです。架空のWeb制作会社「SAMPLE CREATIVE」の会議を題材にした、ポートフォリオ用の作成例です。

デプロイはせず、ローカルで動かします。

## 画面

| ファイルを選ぶ | AIが作る（進み具合） |
| --- | --- |
| ![会議の音声を選び、日付と用語のメモを入れた画面](docs/images/02-file-selected.png) | ![文字起こし・会議の種類の判定などの段階ごとに進み具合を出す画面](docs/images/03-progress.png) |
| **確認・修正** | **登録** |
| ![担当者が未定のToDoに札が付き、右の欄に未定の件数と登録のボタンを出す画面](docs/images/04-review-undecided.png) | ![Googleドキュメントとスプレッドシートへのリンクを出す完了の画面](docs/images/06-done.png) |

画面の会議は、架空のお客さんとの打ち合わせを音声合成で読み上げたものです（6分）。音声を入れてから議事録ができるまで、20〜30秒ほどです。確認・修正の画面だけは、担当者が決まらなかった社内定例（文字起こしのテキスト）で撮っています。担当者が未定のToDoには「担当者未定」の札が付き、選ぶと消えます。

## できること

- 音声（mp3・m4a・wav）、テキスト（txt・md）、Word（docx）、PDF、字幕（ZoomやTeamsのvtt）を受け付け、ファイルの種類でワークフローの流れを分ける
  - 音声はGeminiで文字起こしし、自己紹介や呼びかけから話者の名前をそろえる
  - vttは時刻の行を取り除いて、同じ人の発言をつなげる
- 社外の参加者・社名などを「用語・参加者のメモ」に書いておくと、書き起こしで固有名詞を聞き違えにくくなる（自社名は自動で足す）
- 会議の種類（社内定例・お客さんとの打ち合わせ・1on1・ブレスト・その他）を判定し、種類ごとのテンプレートで議事録を作る
- ToDoを担当者・期限つきで抜き出す。「来週の金曜まで」は会議の日付を基準に日付にし、決まっていないものは「未定」にする
- 画面で、未定の担当者・期限を直してから登録する。直した内容で議事録を作り直す
- 登録すると、議事録をGoogleドキュメントに保存し、会議一覧とタスク表をスプレッドシートに書き込む。担当者と期限がそろったToDoは、Googleカレンダーへの登録と担当者へのメール通知もできる
- あとからタスク表で担当者や期限を決めると、GASが編集を検知して、その時点でカレンダー登録と通知をする

## 構成

```mermaid
flowchart LR
  file["会議のファイル<br/>音声・txt・md・Word・PDF・vtt"] -- 投入 --> ui["Next.jsの画面<br/>ドラッグで投入<br/>オプションを選択"]
  ui -- 実行 --> dify["Difyワークフロー<br/>分岐・会議の種類を判定<br/>議事録とToDoを作成"]
  dify -- JSONで返す --> review["結果と確認<br/>未定の担当者・期限を人が直して登録"]
  review -- 登録 --> gas["GAS<br/>ウェブアプリで受け取る<br/>シートの編集も検知"]
  gas --> doc["Googleドキュメント<br/>議事録を保存"]
  gas --> sheet["スプレッドシート<br/>会議一覧・タスク表・メンバー表"]
  gas --> cal["カレンダー・メール<br/>オプション"]
```

| 要素 | 使うもの |
| --- | --- |
| ワークフロー | Dify（ワークフロー） |
| LLM | Gemini 3.5 Flash-Lite（文字起こし・話者名・議事録・ToDo）、Gemini 3.1 Flash-Lite（会議の種類の判定）。どちらも無料枠 |
| 画面 | Next.js（App Router、TypeScript）、Tailwind CSS、shadcn/ui（Base UI） |
| 保存先 | GAS（ウェブアプリ）、Googleドキュメント、スプレッドシート、カレンダー、Gmail |
| テストデータ | Gemini（台本と正解データの生成）、macOSの`say`とffmpeg（音声） |

DifyのAPIキーとGASのURL・共有シークレットは、サーバー側（Route HandlerとServer Actions）だけで使い、ブラウザには出しません。

詳しくは[仕様書](docs/specification.md)を見てください。

## Difyのワークフローの作り方

ワークフローは、Difyの画面で組み立てず、コードから作ったDSL（YAML）を読み込んでいます。プロンプトとコードノードをGitで管理し、テストできるようにするためです。

1. プロンプト（`dify/prompts/`）、議事録のテンプレート（`dify/templates/`）、コードノード（`dify/code/`）を書き、`npm test`でコードノードとDSLの形を確かめる
2. `npm run build:dify`で、`dify/meeting-minutes.yml`を作る
3. Difyで読み込んで公開する（手順は[Difyの設定手順](docs/dify-setup.md)）

## 評価

会議の台本と正解データ（決定事項・ToDo・担当者・期限）をGeminiで作り、音声にしてワークフローに流し、正解と照らし合わせて採点しています（`npm run eval`）。台本は、相槌が多い・言い直しがある・雑談に脱線する・決定事項がない・担当者があいまい・期限が出てこない・数字が多い・途中で結論が変わる・雑音がある、の9パターンです。

ToDoと決定事項が正解と同じものかどうかはGeminiに判定させ、担当者と期限はプログラムで比べます。9本での結果です。

| 項目 | 音声（mp3） | テキスト（txt） |
| --- | --- | --- |
| 会議の種類の正解率 | 100% | 100% |
| ToDoの再現率（正解のうち出力にあった割合） | 87% | 89% |
| ToDoの適合率（出力のうち正解にあった割合） | 100% | 97% |
| 担当者の正解率 | 88% | 100% |
| 期限の正解率 | 97% | 100% |
| 決定事項の再現率・適合率 | 95%・78% | 100%・95% |
| 撤回された案が決定事項に入った数 | 0件 | 0件 |

LLMの答えは毎回少し変わるので、数ポイントの差は揺れの範囲です。

テキストでは担当者と期限がすべて合っていて、音声での担当者の誤りは、話者の聞き分けの誤りから来ています。そのため、担当者と期限は画面で人が確認してから登録する流れにしています。

## ファイル構成

| パス | 内容 |
| --- | --- |
| `dify/meeting-minutes.yml` | Difyのワークフロー（DSL）。Difyに読み込む（`npm run build:dify`で生成） |
| `dify/prompts/` | LLMノードのプロンプト |
| `dify/templates/` | 会議の種類ごとの議事録のテンプレート |
| `dify/code/` | コードノード（JavaScript） |
| `dify/probe.yml` | 各ファイル形式がDifyで読めるかを確かめた、動作確認用のワークフロー |
| `src/dify/` | ノードとつなぎ方の定義（ここからDSLを組み立てる）と、コードノード・DSLのテスト |
| `src/app/` | ルーティング（画面のページ、Route Handler、404・エラーのページ） |
| `src/components/` | 画面の部品（`minutes/`は議事録を作る画面、`history/`はこれまでの議事録、`layout/`はページの枠、`ui/`はボタンや入力欄。shadcn/uiの部品もここ） |
| `src/actions/` | Server Actions（GASへの登録） |
| `src/queries/` | データの取得（スプレッドシートの会議一覧とメンバー表） |
| `src/schemas/` | Zodのスキーマと、そこから作る型（Difyの結果、画面から送る内容、GASの応答など） |
| `src/lib/` | Dify・GASの呼び出し、議事録のMarkdownの組み立て、ファイルのチェックなどの共通の処理 |
| `src/config/` | サイト名とメニュー、環境変数の読み込み |
| `src/data/members.json` | 架空の会社のメンバーと、お客さんの登場人物 |
| `gas/` | GASのコード（スプレッドシートの準備、登録、カレンダーとメール、編集の検知）。テストは`src/gas/` |
| `testdata/scenarios/` | 会議の台本と正解データ（Geminiで生成し、見直したもの） |
| `src/scripts/testdata/` | 台本の生成と、音声・文字起こしの各形式への書き出し |
| `src/scripts/eval/` | 評価（Difyに流して採点する）と、保存した結果の採点し直し |
| `src/tests/e2e/` | E2Eとアクセシビリティのテスト |
| `AGENTS.md`・`docs/`（`typescript.md`など） | AIでコードを書くときのルール |
| `docs/specification.md` | 仕様書 |
| `docs/design.md` | 見た目の決まり（ほかの2つのDifyのデモと共通） |
| `docs/dify-setup.md` | Difyの設定手順 |
| `docs/gas-setup.md` | GASの設定手順 |

## 開発

Node.js 24以上で動かします。

```sh
npm install
cp .env.example .env.local   # キーなどの設定（gitに入れない）
npm run dev                  # http://localhost:3000
```

`.env.local`には、GeminiのAPIキー（台本の生成と評価の採点に使う）、DifyのAPIキー、GASのウェブアプリのURLと共有シークレットを入れます。GASの設定が済むまでは、登録と履歴の画面は使えません（議事録の作成と確認までは動きます）。

| コマンド | 内容 |
| --- | --- |
| `npm test` | ユニットのテスト（コードノード、DSL、画面の共通の処理、GAS、採点） |
| `npm run typecheck`・`npm run lint` | 型チェックとESLint |
| `npm run format` | Prettierで整形する |
| `npm run build:dify` | プロンプトとコードノードから、DifyのDSLを作り直す |
| `npm run build:gas` | `src/data/members.json`から、GASのメンバー表の初期値（`gas/members.js`）を作り直す |
| `npm run testdata:generate` | 台本と正解データをGeminiで作る |
| `npm run testdata:render` | 台本から音声（mp3・m4a・wav）と文字起こし（txt・md・vtt・docx・pdf）を作る（macOSのみ） |
| `npm run eval` | 台本をDifyに流して採点する。`--format transcript.txt`で形式を変えられる |
| `npm run eval:rescore -- reports/eval/<日時>` | Difyに流し直さず、保存した結果を採点し直す |
| `npm run gas:push` | GASのコードを送る（clasp） |
| `npm run gas:check` | GASのウェブアプリの動作確認 |
| `npm run demo:capture` | 紹介用の素材を作る（本物のDifyで作成から登録までを操作し、録画とスクリーンショットを`demo-output/`に書き出す） |

## テスト

| 種類 | コマンド | ツール | 確かめていること |
| --- | --- | --- | --- |
| 静的解析 | `npm run typecheck`・`npm run lint` | TypeScript、ESLint | 型エラーと書き方のルール |
| ユニット | `npm test` | Node.jsのテストランナー（`node --test`） | コードノード（vttの整形、本文の整え、話者名の照合、議事録の組み立て）、DSLの形、議事録のMarkdownの作り直し、ファイルのチェック、GASの登録・通知の判断、採点 |
| E2E・アクセシビリティ | `npm run test:e2e` | Playwright、axe | ファイルの選択とチェック、進み具合、確認・修正（未定の担当者を直す、ToDoの追加・削除）、エラーの表示、履歴。各画面のアクセシビリティ（WCAG 2のAとAA）。PCとスマホの幅の両方 |
| 精度の評価 | `npm run eval` | Dify、Gemini | 上の「評価」 |

- E2Eでは、Difyへの実行（`/api/minutes`）を決まった結果に差し替えます。無料枠の回数を使わず、毎回同じ結果で確かめるためです。「登録する」は押しません（本物のスプレッドシートに書き込むため）。
- 3000番のポートをほかのアプリが使っているときは、`PORT=3200 npm run test:e2e`のように変えられます。
- E2Eを初めて動かすときは、`npx playwright install chromium`でブラウザを入れます。
- GitHubにpushすると、GitHub Actions（`.github/workflows/ci.yml`）で静的解析とユニットのテストが動きます。

## ダミーデータについて

会社名・人名・会議の内容は、すべて架空です。本物の会議は、無料枠のGemini（入力が学習に使われることがある）に流さないようにしています。デモのメンバー表のメールアドレスは、GASのスクリプトプロパティに置いた1つのアドレスにそろえ、架空の人物宛てにメールが送られないようにしています。
