# KeishiS.github.io

[研究者プロフィールとブログ](https://www.keishis.me/) を Astro で生成し、
GitHub Pages で配信しています。

[公開記事の執筆](docs/WRITING.md#公開記事) · [限定公開ページの作成](docs/WRITING.md#限定公開ページ) · [CSS の変更](docs/STYLING.md) · [サイトの設計](docs/DESIGN.md)

## ローカルでの起動

Node.js 24 以上と、[package.json](package.json) の
`packageManager` に指定した pnpm を使います。
x86_64 Linux で Nix を使う場合は、先に `nix develop` を実行します。
原稿の検査に使う AdocWeave CLI と PDF の生成に使う Typst もそろいます。

リポジトリのルートで次を実行し、表示された URL を開きます。
公開部分の編集には復号鍵も `.env` も不要です。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

開発中はヘッダーの A・B・C で[配色を比較](docs/STYLING.md#配色の比較)できます。
月と太陽のボタンで、各案のライトモードとダークモードを切り替えます。

## 内容の更新

| 更新する内容 | 編集先 |
|---|---|
| プロフィール、経歴、業績、ポートフォリオ、資格 | [info.json](info.json) |
| ホームの更新履歴 | [CHANGELOG.toml](CHANGELOG.toml) |
| 日本語と英語のメニューや見出し | [src/i18n/ui.ts](src/i18n/ui.ts) |
| ブログと限定公開ページ | [原稿の置き場所と書き方](docs/WRITING.md) |

自己紹介は `bio_ja` と `bio_en` に平文で書きます。
業績の発表年月は `"issued": { "date-parts": [[2026, 4]] }` のように
年と月（1〜12）で指定します。
ホームにも載せる業績や制作物には `"featured": true` を付けます。
ホームの[代表記事](docs/WRITING.md#ホームの代表記事)は原稿ごとに選べます。

YouTube は `info.json` の `profile.social.youtube` にチャンネルの URL を
入力します。空欄の間は、自己紹介にもフッターにもリンクを表示しません。

更新履歴はファイルの先頭に `[[versions]]` を追加し、
`version`、`date`（例 `"2026-04-01"`）、`summary` を記入します。

## 変更の確認

原稿の書式と構文を検査するには AdocWeave CLI が必要です。Nix を使わない場合は、
[指定バージョン](scripts/adocweave-cli.json) の実行ファイルを
[配布ページ](https://github.com/KeishiS/adocweave/releases)
から入手し、`PATH` の通った場所に置きます。

[プルリクエストの検査](.github/workflows/lint.yml) と同じ順で実行します。

```sh
pnpm format:adoc:check
pnpm lint:adoc
pnpm run verify
```

最初の 2 つは公開原稿の検査です。`pnpm run verify` は型検査とテストを実行し、
公開分をビルドしてリンク、共有画像、検索データを検査します。
生成したサイトは `pnpm preview` で確認できます。
ビルドだけをやり直す場合は `pnpm build` を使います。

### ブログの動作確認

- `/ja/blog/` または `/en/blog/` で検索語を空白で区切ると、すべての語を含む記事が表示されます。
- 見出しの横ではその節の URL、コード欄では行番号を除いた原文をコピーできます。

## 本番への反映

`main` に変更が入ると、[GitHub Actions](.github/workflows/ci.yml) が
限定公開原稿を復号し、全原稿と生成結果を検査してから GitHub Pages に配信します。
配信環境では復号に `GIT_CRYPT_KEY_B64`、限定公開 URL の生成に
`PRIVATE_PAGE_SALT` を使います。
