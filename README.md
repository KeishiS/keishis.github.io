# KeishiS.github.io

研究業績、プロフィール、ブログを掲載する静的サイトです。Astro で HTML を生成し、GitHub Pages で配信します。公開部分は復号鍵なしで開発できます。

## 開発環境

Node.js 24 以上と `package.json` の `packageManager` に指定した pnpm を使います。Nix を使う場合は、リポジトリのルートで `nix develop` を実行すると、原稿の検査に使う AdocWeave CLI と PDF の生成に使う Typst も利用できます。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

ターミナルに表示された URL をブラウザーで開きます。ビルド結果を確認するには `pnpm build` に続けて `pnpm preview` を実行します。`preview` は直前に生成した `dist/` を配信します。

## 内容の更新

| 対象 | 編集先 |
|---|---|
| プロフィール、経歴、業績、ポートフォリオ | `info.json` |
| ホームに表示する更新履歴 | `CHANGELOG.toml` |
| 日本語と英語の画面表示 | `src/i18n/ui.ts` |
| 公開記事 | `src/data/blog/{ja,en}/<slug>/index.adoc` |
| 限定公開ページ | `src/data/private/{ja,en}/<pageId>/index.adoc` |

業績やポートフォリオをホームにも掲載する場合は `featured` を `true` にします。業績の発表年月には年と 1〜12 の月を指定します。自己紹介の `bio_ja` と `bio_en` は平文です。

### 公開記事

記事の URL に使う名前をディレクトリ名（`slug`）にします。例えば `src/data/blog/ja/example/index.adoc` は `/ja/blog/example/` で公開されます。英語版を同じ `slug` で作ると、両方に言語切り替えが表示されます。

```asciidoc
= 記事のタイトル
:description: 一覧や共有時に表示する説明
:author: 著者名
:published_at: 2026-01-15
:revdate: 2026-01-15
:tags: Julia, Research

== はじめに

記事の本文です。
```

`published_at` は公開日、`revdate` は最終更新日です。`tags` は省略できます。`blog` 内の記事はすべて公開され、一覧、タグ別ページ、RSS、サイトマップの対象になります。従来の `restricted` 属性は廃止しました。

### 画像と PDF

記事と同じディレクトリに `assets/` を作り、画像、音声、動画、Typst 原稿を置きます。配信対象の拡張子は [assets.ts](src/lib/content/assets.ts) に定義しています。英語記事の添付ファイルが見つからない場合は、同じ `slug` の日本語記事から補います。

```asciidoc
image::assets/chart.png[実験結果]

link:assets/handout.pdf[配布資料]
```

この例では `assets/handout.typ` から PDF を生成します。開発中は PDF を開くたびに変換し、本番ビルドでは `dist/` に直接書き込みます。原稿側に残った PDF、メモ、ソースファイルはコピーしません。

### 限定公開ページ

URL を知っている人が閲覧できます。ブログ一覧、RSS、サイトマップには掲載せず、検索エンジン向けに `noindex, nofollow` を指定します。

1. `git-crypt` を用意し、鍵のある環境で `git-crypt unlock` を実行します。
2. `.env.example` を参考に、リポジトリのルートの `.env` または環境変数に `PRIVATE_PAGE_SALT` を設定します。本番と同じ URL が必要な場合は本番と同じ値を使います。
3. `src/data/private/ja/<pageId>/index.adoc` にタイトル、`description`、本文を書きます。`author` と `published_at` は任意です。`pageId` は 1 階層のディレクトリ名です。
4. `pnpm dev:private` で起動し、別のターミナルで `pnpm private:urls` を実行します。表示された URL のパスを開発サーバーで開きます。

`pageId` や `PRIVATE_PAGE_SALT` を変更すると配布済みの URL が変わります。URL 一覧の出力は共有ログに残さないでください。限定公開ページを含めて確認するときは `pnpm build:private`、`pnpm check:dist`、`pnpm preview` の順に実行します。

## 変更の検証と配信

```sh
pnpm format:adoc:check
pnpm lint:adoc
pnpm run verify
```

最初の 2 コマンドは AdocWeave CLI で公開原稿の書式と構文を検査します。`pnpm run verify` では型検査、テスト、公開分のビルド、内部リンクと共有画像の検査を実行します。限定公開のテストには一時ディレクトリ内のダミー原稿を使います。Typst が利用できる環境では PDF の生成も検査します。

プルリクエストでは公開分を検証します。`main` への反映時には GitHub Actions が `GIT_CRYPT_KEY_B64` で原稿を復号し、全原稿の検査と限定公開分を含むビルドを行ってから配信します。

画面構成と実装上の役割分担は [設計文書](docs/DESIGN.md) にまとめています。`archive/` は旧形式の原稿の保管場所で、ビルド対象外です。
