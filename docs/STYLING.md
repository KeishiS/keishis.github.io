# CSS の変更ガイド

[開発サーバーを起動](../README.md#ローカルでの起動)し、変更したい要素をブラウザーで開きます。
引用の色を変える場合は[引用の変更例](#引用の変更例)、本文を狭くする場合は
[日本語の行幅の変更例](#日本語の行幅の変更例)から試せます。

## 変更箇所の早見表

| 変更したいもの | 編集先 | 探す箇所 |
|---|---|---|
| サイト全体の配色・書体・余白 | [global.css](../src/styles/global.css) | `@theme`、`:root`、`.dark` |
| 日本語の禁則・改行・文字間隔 | [global.css](../src/styles/global.css) | `@layer base` の `:lang(ja)` |
| 共通の表示幅・セクションと見出し | [global.css](../src/styles/global.css) | `.page-width`、`.section-shell`、`.section-header` |
| ホームの氏名・自己紹介 | [HeroSection.astro](../src/components/sections/HeroSection.astro) | `.hero-title`、`.hero-lead` |
| ブログ一覧の配置・記事の余白 | [BlogListing.astro](../src/components/blog/BlogListing.astro)、[PostCard.astro](../src/components/patterns/PostCard.astro) | `.post-listing`、`<article>` の `class` |
| 記事タイトル・本文と目次の配置 | [ArticleLayout.astro](../src/layouts/ArticleLayout.astro) | `<h1>`、`.article-grid`、`max-w-4xl` |
| 目次の追従・現在の節の強調 | [ArticleToc.astro](../src/components/blog/ArticleToc.astro) | `.article-toc`、`a[aria-current]` |
| 記事の文字サイズ・行幅・行間 | [asciidoc.css](../src/styles/asciidoc.css) | `--article-size`、`--article-measure`、`line-height` |
| 引用・図表・数式・脚注 | [asciidoc.css](../src/styles/asciidoc.css) | [記法とセレクタの対応表](#記法とセレクタの対応表) |
| 注記・例・定理の色と余白 | [asciidoc.css](../src/styles/asciidoc.css) | `--block-accent`、`--block-heading`、`--block-bg` |
| 画像の原寸表示と全体表示 | [ArticleImageViewer.astro](../src/components/blog/ArticleImageViewer.astro) | `.viewport`、`.viewport.fit` |
| コードの配色・行間・余白 | [global.css](../src/styles/global.css)、[asciidoc.css](../src/styles/asciidoc.css) | `--color-code-*`、`--shiki-token-*`、`--code-gutter`、`font` |
| コードのコピーボタン | [ArticleActions.astro](../src/components/blog/ArticleActions.astro) | `.copy-code` |
| 記事の印刷・PDF 保存 | [asciidoc.css](../src/styles/asciidoc.css) | 末尾の `@media print` |

## Tailwind CSS と通常の CSS の使い分け

**部品の余白や配置**は、まず `.astro` の `class` を確認します。
例えば記事一覧の上下の余白は `PostCard.astro` の `py-8 md:py-10` で指定します。
幅 48rem 以上で余白をさらに広げるには `md:py-10` を `md:py-12` に替えます。
部品固有の複雑な指定は、同じファイルの `<style>` にまとめます。
複数の部品で使う `.section-shell` のようなクラスは、`global.css` に置きます。

**記事の本文**は AdocWeave が原稿から HTML に変換し、Astro が `set:html` で挿入します。
部品の `<style>` は通常、その部品に直接書いた要素にだけ適用されます。
変換後の要素には `asciidoc.css` で `#article-body` または `.prose` に続けて指定します。
公開記事と限定公開ページではこの CSS を共有します。
[BaseLayout.astro](../src/layouts/BaseLayout.astro) が `global.css` を読み込み、
その先頭で Tailwind CSS、本文の基本書式、`asciidoc.css` を読み込んでいます。

## 色と余白の指定

CSS 変数は、色や寸法に用途別の名前を付けたものです。
同じ値を Tailwind のクラスと通常の CSS の両方から使えます。

| 用途 | Tailwind のクラス | 通常の CSS |
|---|---|---|
| カードの背景 | `bg-surface` | `background-color: var(--color-surface);` |
| 補足の文字色 | `text-fg-subtle` | `color: var(--color-fg-subtle);` |
| 見出しの書体 | `font-display` | `font-family: var(--font-display);` |
| カードの角丸 | `rounded-card` | `border-radius: var(--radius-card);` |
| 要素間の余白 | `gap-[var(--spacing-gap-md)]` | `gap: var(--spacing-gap-md);` |

開発環境と公開サイトでは、生成りと青緑を基調とする共通の配色を使います。
全体の色を変えるときは `global.css` の `@theme` で通常色を、`.dark` で暗い配色を調整します。
ヘッダーでダークモードにすると `<html>` に `dark` クラスが付きます。
部品に既存の色変数を使えば、明暗の切り替えに合わせて色が変わります。

コードでは、例えば文字列の色を `global.css` の `--color-code-string` で指定します。
キーワードにはサイトのアクセント色を使っています。コード内だけでキーワードの色を変えるには、
`asciidoc.css` の `--shiki-token-keyword` に別の色変数を指定します。

囲みの幅と余白は[記事の表示規則](DESIGN.md#記事の表示)に合わせます。
例えば定理の配色を変えるには、`.role-theorem` の `--block-accent` で左線と背景の基調色を、
`--block-heading` で見出しの色を指定します。両テーマで同じ変数を使えます。

## 記法とセレクタの対応表

セレクタは CSS を適用する要素を選ぶ記述です。`>` は直下の子要素、空白は内側にある子孫要素を選びます。
表では HTML の属性の一部を省いています。原稿の例は[執筆ガイド](WRITING.md#本文の記法)にあります。

| AsciiDoc の記法 | 生成される主な HTML | CSS セレクタ |
|---|---|---|
| 節見出し `==`、小見出し `===` | `<h2>`、`<h3>` | `#article-body h2`、`#article-body h3` |
| 通常の段落 | `<p>` | `#article-body > p` |
| 導入文 `[.lead]` | `<p class="lead role-lead">` | `#article-body .role-lead` |
| 引用 `[quote]` | `<div class="quote"><blockquote>` | `.prose .quote > blockquote` |
| `[quote, 著者, 書名]` の出典 | `<div class="attribution">` 内の `<cite>` | `.prose .quote > .attribution`、`.prose .attribution > cite` |
| 詩 `[verse]` | `<div class="verse"><pre>` | `.prose .verse > pre` |
| 強調 `#語句#` | `<mark>` | `.prose mark` |
| `[.shortcuts]` の段落内のバッククォート | `<kbd>` | `.prose kbd` |
| チェックリスト `* [x]`、`* [ ]` | `<span class="checklist-marker" data-checked="…">` | `.prose .checklist-marker` |
| 例 `====` | `<div class="example">` | `.prose .example` |
| 折りたたみ `[%collapsible]` | `<details><summary>` | `.prose details > summary` |
| 注記 `NOTE:` | `<div class="admonition admonition-note">` | `.prose .admonition-note` |
| 定理 `[.theorem]` と `--` | `<div class="open role-theorem">` | `.prose .role-theorem` |
| コード `[source,typescript]` | `<figure class="source-block">` 内の `<pre><code>` | `.prose .source-block pre > code` |
| コードのタイトル `.使用例` と言語名 | `<figcaption>` 内の `<span>` | `.code-title`、`.code-language`、説明文中の `.code-title code` |
| 行番号 `[source,python,linenums]` | `<span class="line" data-line="1">` | `.prose .source-block .line[data-line]::before` |
| 表 `\|===` | `<table class="table-frame-all …">` | `#article-body table[class*="table-frame-"]` |
| 画像 `image::` と説明 | `<figure class="image-block">` 内の `<img>`、`<figcaption>` | `.prose figure.image-block img`、`.prose figure.image-block > figcaption` |
| 数式 `stem:[...]`、`[stem]`（LaTeX） | 組版前の `<code>`、`<pre>` | `.prose code.math-latex`、`.prose pre.math-latex` |
| 脚注 `footnote:[...]` | `<sup class="footnote">`、文末の `<li>` | `.prose .footnote-ref`、`.prose .footnotes li:target` |
| 文献 `[[[id,1]]]` | `<span class="bibliography-anchor">` | `.prose .bibliography-anchor` |
| 水平線 `'''` | `<hr>` | `#article-body hr` |

- 記事タイトルの `h1` は本文の外にあるため、`#article-body h1` では選べません。
- タイトルのない 1 行のコードには `figcaption` がありません。
  コピーボタンは `pre` の隣に置きます。
- 画像は拡大用のボタンに包まれることがあります。`figure.image-block img` なら両方の状態に適用できます。
- MathJax による組版後は、数式の要素が `mjx-container` に変わります。
  文中の式は `mjx-container[jax="CHTML"]:not([display])`、
  別行の式は `.math-block` で調整します。

## 引用の変更例

引用の背景と左線は `.quote`、文章の書体は `blockquote`、出典は `.attribution` で調整します。
引用と詩の両方を変えるには `asciidoc.css` の `.prose :is(.quote, .verse)` を編集します。
引用だけにアクセント色を使う場合は、その規則の後に次を追加します。

```css
.prose .quote {
    border-inline-start-color: var(--color-accent-strong);
    background-color: var(--color-accent-soft);
}
```

## 日本語の改行と行幅

日本語では `line-break: strict` で小さい「ッ」などが行頭に来るのを避けます。
段落やリストでは `text-wrap: pretty` で短い最終行を減らします。
`text-autospace: normal` で和文と英数字の間隔を補い、
原稿の[半角スペース](WRITING.md#日本語の表記)も残します。

見出しと自己紹介は `text-wrap: balance` で行の長さをそろえます。
対応ブラウザーでは `word-break: auto-phrase` で文節の区切りも考慮します。
自己紹介は `info.json` の `bio_ja` の改行ごとに段落を分けます。

### 日本語の行幅の変更例

日本語の段落や引用の幅を全角約 38 字から約 35 字に狭めるには、
`asciidoc.css` の既存の `#article-body:lang(ja)` で次の変数だけを変更します。

```css
#article-body:lang(ja) {
    --article-measure: calc(35 * var(--article-size));
}
```

文字サイズと行間はそのままです。英語の本文、図表、コードの幅も変わりません。

## 特定の段落だけを装飾する方法

原稿で選んだ段落だけにスタイルを付けるには、段落の用途を表す名前（ロール）を使います。
例えば読書メモ用に `memo` を追加する場合は次の 3 か所を編集します。

1. [`.adocweave.toml`](../.adocweave.toml) の `[html]` にある `roles` の配列に
   `"memo"` を追加します。既存の名前は残します。
2. 原稿の対象段落の直前に `[.memo]` と書きます。
3. `asciidoc.css` に次を追加し、開発サーバーを再起動します。

```css
#article-body .role-memo {
    padding: var(--spacing-gap-md);
    background-color: var(--color-surface);
    border-radius: var(--radius-card);
}
```

AdocWeave は許可した名前に `role-` を付けて出力します。タイトル付きの段落では
外枠の `div.titled-block` にクラスが付くため、`p.role-memo` より `.role-memo` が適しています。

## 表示の確認

1. `pnpm dev` で起動し、`/ja/blog/test-syntax/` と `/en/blog/test-syntax/` を開きます。
   数式や定理は `/ja/blog/test-math-theorem/` と `/en/blog/test-math-theorem/` で確認します。
2. ヘッダーで明暗を切り替え、狭い画面と広い画面で文字の読みやすさと横のはみ出しを確認します。
   本文は常に中央に配置されます。記事の表示領域の幅が 80rem 以上のときだけ、右側の余白で目次が
   スクロールに追従することを確認します。印刷プレビューでは目次が表示されないことを確認します。
3. 変更が反映されない場合は、開発者ツールで要素を選び、適用中の規則と上書きされた指定を確認します。
   `dist/` はビルドのたびに再生成されるので、修正は `src/` 内で行います。
4. [変更の確認](../README.md#変更の確認)に従って検査し、
   `pnpm preview` でビルド結果も確認します。
