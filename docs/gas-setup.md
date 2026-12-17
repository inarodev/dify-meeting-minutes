# GASの設定手順

議事録をGoogleドキュメントに保存し、会議一覧・タスク表をスプレッドシートに書き込むGAS（Google Apps Script）の準備です。コードは`gas/`にあり、clasp（GASをコマンドで扱うツール）でGoogleに送ります。

本人しかできない作業（Googleへのログインと承認）には【本人】と付けています。それ以外は、Claude Codeが行えます。

## 1. claspを使えるようにする

1. 【本人】https://script.google.com/home/usersettings を開き、「Google Apps Script API」をオンにする
2. 【本人】`npx clasp login`を実行し、開いたブラウザでGoogleアカウントを選んで許可する
   - 認証情報は`~/.clasprc.json`（ホームフォルダ）に保存される。リポジトリには入らない

## 2. GASのプロジェクトを作ってコードを送る

```sh
cp gas/appsscript.json /tmp/appsscript.json   # create-scriptが既定の内容で上書きするので、先に退避
npx clasp create-script --type standalone --title "議事録・タスク自動化（デモ）" --rootDir gas
cp /tmp/appsscript.json gas/appsscript.json   # 退避した内容に戻す
npx clasp push --force
```

- `.clasp.json`（スクリプトのID）はリポジトリの直下にでき、`.gitignore`でコミットしない
- 送るファイルは`.claspignore`で決めている（`gas/`の`.js`と`appsscript.json`だけ。テストは送らない）
- コードを直したら`npm run build:gas`（メンバー表の初期値を作り直す）と`npx clasp push --force`

## 3. スクリプトプロパティを入れる

GASのエディタ（`npx clasp open-script`で開く）の「プロジェクトの設定」→「スクリプト プロパティ」に、次の2つを入れる。

| プロパティ | 値 |
| --- | --- |
| `SHARED_SECRET` | Next.jsと共有するシークレット。`.env.local`の`GAS_SHARED_SECRET`と同じ値（`openssl rand -hex 32`などで作る） |
| `DEMO_EMAIL` | 【本人】自分のメールアドレス。メンバー表のメールアドレスはすべてこれになる（架空の人に実際のメールを送らないため） |

## 4. setupを実行する

1. GASのエディタで`setup.gs`を開き、関数`setup`を選んで「実行」を押す
   - 関数の選択は、開いているファイルの最初の関数になっている。`config.gs`を開いたままだと`columnOf`が実行され、「Cannot read properties of undefined」のエラーになる
2. 【本人】承認の画面が出たら、自分のアカウントを選んで許可する（スプレッドシート・ドキュメント・ドライブ・カレンダー・メール・トリガーを使うため）
   - 「Googleで確認されていないアプリ」と出たら、「詳細」→「（安全ではないページ）に移動」で進む（自分で作ったスクリプトなので問題ない）
3. 実行ログに、作られたスプレッドシートとフォルダのURLが出る。Googleドライブにフォルダ「議事録・タスク自動化（デモ）」ができ、その中にスプレッドシート（会議一覧・タスク表・メンバー表）がある

setupは何度実行しても、足りないものだけを作る（メンバー表を手で直した内容は残る）。

## 5. ウェブアプリとしてデプロイする

```sh
npx clasp create-deployment --description "初回"
```

- 出てきたデプロイID（`AKfycb…`）から、URLは`https://script.google.com/macros/s/<デプロイID>/exec`になる。`.env.local`の`GAS_WEBAPP_URL`に入れる
- アクセスできる人は`gas/appsscript.json`の`webapp`の設定（実行するのは自分、アクセスは全員）。共有シークレットがないリクエストは`unauthorized`を返す
- コードを直したあとは、同じデプロイIDで`npx clasp create-deployment -i <デプロイID>`を実行すると、URLを変えずに更新できる

## 6. 動作を確かめる

```sh
npm run gas:check   # メンバー表を読めるか、共有シークレットが合っているかを確かめる
```
