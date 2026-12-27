# 記事の書き方

[開発環境の準備](../README.md#ローカルでの起動) が済んだら、公開範囲に合わせて原稿の置き場所を選びます。
どちらも AsciiDoc で書き、ファイル名は `index.adoc` にします。

| 公開範囲 | 日本語の原稿例 | 閲覧方法 |
|---|---|---|
| [公開記事](#公開記事) | `src/data/blog/ja/reading-notes/index.adoc` | 一覧、検索、RSS などから閲覧 |
| [限定公開ページ](#限定公開ページ) | `src/data/private/ja/<pageId>/index.adoc` | URL を知る人が認証なしで閲覧 |

**`blog/` に置いた記事はすべて公開されます。** `restricted` 属性や未来の公開日を指定しても非公開にはなりません。

## 公開記事

次の例を `src/data/blog/ja/reading-notes/index.adoc` に保存します。
`pnpm dev` で起動したサイトの `/ja/blog/reading-notes/` を開きます。

```asciidoc
= 読書ノート
:description: 今月読んだ統計学の本を振り返ります。
:author: 著者名
:published_at: 2026-04-12
:revdate: 2026-04-12
:category: review
:tags: 統計学, 読書

[.lead]
一番印象に残ったのは、最初の章にある問いでした。

[#question]
== 最初の問い

ここに本文を書きます。
```

タイトルから最初の空行までが文書ヘッダーです。タイトル、概要（`description`）、
著者（`author`）、公開日（`published_at`）、最終更新日（`revdate`）は必須です。
本文でこれらの属性を変更しても、記事の情報にはヘッダーの値を使います。

`category` は次の表から 1 つ選びます。省略時は `technical` です。
話題を表す `tags` は任意で、複数あれば半角コンマで区切ります。

| 技術 | 研究 | 書評 | 日記 | 随筆 |
|---|---|---|---|---|
| `technical` | `research` | `review` | `diary` | `essay` |

英語版は `src/data/blog/en/reading-notes/index.adoc` に置きます。
言語の後のパスをそろえると、両方の記事に言語切り替えが表示されます。

### ホームの代表記事

ホームに載せたい記事の文書ヘッダーに `:featured: true` を追加します。
日本語と英語で別々に選べます。指定した記事を公開日の新しい順に並べ、
該当する記事がない言語では見出しも省きます。

## 日本語の表記

タイトル、概要、見出し、本文、画像の説明には同じ規則を使います。

- 句読点は「、。」、丸括弧は「（）」で統一します。
- 「Python で学ぶ AI」のように、日本語と英単語の間に半角スペースを 1 つ入れます。
  「機械学習（ML）の研究です。」のように、句読点や括弧の前後には空白を足しません。
- タイトルと概要は一覧や検索結果にも載るため、バッククォートを使わずに書きます。
  本文ではコマンド、ファイル名、識別子など、正確な綴りを示す箇所に使います。
- コード、数式、URL、端末の出力や引用は原文の表記を保ちます。

## 本文の記法

| 原稿の見本 | 開発サーバーでの表示先 |
|---|---|
| [日本語の基本記法](../src/data/blog/ja/test-syntax/index.adoc) | `/ja/blog/test-syntax/` |
| [英語の基本記法](../src/data/blog/en/test-syntax/index.adoc) | `/en/blog/test-syntax/` |
| [日本語の数式と定理](../src/data/blog/ja/test-math-theorem/index.adoc) | `/ja/blog/test-math-theorem/` |
| [英語の数式と定理](../src/data/blog/en/test-math-theorem/index.adoc) | `/en/blog/test-math-theorem/` |

- 導入文を強調するには、段落の直前に `[.lead]` を置きます。
- 節の見出しには `==`、小見出しには `===` を使います。
  この 2 種類の見出しのうち、目次に含めるものが合計 3 件以上あり、
  記事の表示領域の幅が 80rem（標準設定で 1280px）以上のとき、本文の右側に目次が表示されます。
  見出しを変えてもリンクを保つには、直前に `[#question]` のような固定 ID を置きます。
- 子の箇条書きには行頭から `** 項目`、子の番号付きリストには `.. 項目` と書きます。
  空白で字下げするだけでは、記号が文章に残ります。
- チェックリストは完了なら `* [x] 項目`、未完了なら `* [ ] 項目` と書きます。
- 機械翻訳の案内は英語記事の冒頭に `NOTE:` で添えます。
  操作前に注意が必要な内容には `WARNING:` を使います。

### キーボード操作

キー操作を説明する段落には `[.shortcuts]` を付けます。
その段落のバッククォートで囲んだ部分をキーとして表示します。

```asciidoc
[.shortcuts]
`Ctrl+C` でコピーし、`Ctrl+V` で貼り付けます。
```

### 数式と定理

LaTeX の数式には `latexmath:[x^2]` を使います。`stem:[...]` や `[stem]` を使う場合は、
ヘッダーに `:stem: latexmath` を指定します。未指定の場合は AsciiMath と解釈されます。
長い式は `[stem]` の直後に `++++` で囲んで別行に置きます。
等式の変形を縦に並べる例は、数式と定理の見本の「補題」にあります。

定理は `--` で囲み、タイトルの `{counter:theorem-num}` で番号を進めます。
`====` で囲むと例の番号も付きます。

```asciidoc
[.theorem]
.定理 {counter:theorem-num}
--
素数は無限に存在する。
--
```

### コードブロック

言語名を `[source,python]` のように指定し、コードを `----` で囲みます。
タイトルがファイル名やパスだけなら、直前に `.main.py` のように書きます。
アンダースコアが強調として解釈される場合は、`.+src/__init__.py+` のように
`+` で囲むと元の文字を保てます。説明文の中でファイル名を示すときは、
`` .`Cargo.toml` の設定例 `` のようにファイル名をバッククォートで囲みます。

```asciidoc
.main.py
[source,python]
----
def square(x):
    return x ** 2
----
```

行番号は通常表示しません。本文で行を参照するときは `[source,python,linenums]`、
8 行目からの抜粋なら `[source,python,linenums,start=8]` と指定します。
コピーするときは行番号を除き、元の改行と字下げを保ちます。
設定ファイルは `[source,yaml]` など実際の形式を指定します。
実行結果や複数言語が混じる端末の記録には `[source,text]` を使います。

### 引用と参考文献

長い引用は `____` で囲みます。著者名に続けて書名やページを指定します。
半角コンマを含む項目は二重引用符で囲みます。

```asciidoc
[quote, 著者名, "『書名』出版社、2025年、42–43頁"]
____
引用文の最初の段落です。

空行を挟むと次の段落になります。
____
```

日記なら `[quote, 4月12日の日記]` のように日付だけを添えられます。
改行を残す場合は `quote` を `verse` に替えます。短い引用に脚注を付けるときは、
`「引用文」 footnote:[出典]` のように `footnote:` の前に半角スペースを入れます。

参考文献をまとめる場合は、本文と文末の一覧で同じ ID を使います。
次の例では `astro` が ID、`1` が表示ラベルです。

```asciidoc
詳しくは公式ドキュメント <<astro>> を参照してください。

[bibliography]
== 参考文献

* [[[astro,1]]] Astro. https://docs.astro.build/ja/[Astro ドキュメント]
```

### 画像と PDF

`index.adoc` と同じ場所に `assets/` を作ります。
画像の角括弧には、図を見なくても要点が伝わる代替テキストを書きます。
表示幅は画面に合わせて調整されるので、通常は寸法の指定を省きます。
次の例では `assets/chart.png` と `assets/handout.typ` を用意します。

```asciidoc
.実験結果
image::assets/chart.png[温度が上がるほど処理時間が短くなる折れ線グラフ]

link:assets/handout.pdf[配布資料]
```

PDF は Typst が `.typ` から生成します。手元の PDF を置いても配信されません。
`assets/` 内の画像・音声・動画など、[配信対象の形式](../src/lib/content/assets.ts)は、
本文から参照していなくても配信されます。配布するものだけを置いてください。
英語の公開記事で添付ファイルが足りない場合は、対応する日本語記事から補います。

## 限定公開ページ

ブログ一覧、全文検索、RSS、サイトマップには掲載しません。**URL を知る人は誰でも閲覧できます。**

1. 鍵のある環境で `git-crypt unlock` を実行します。鍵ファイルを使う場合は引数にそのパスを指定します。
2. [設定例](../.env.example) を参考に、リポジトリ直下の `.env` または環境変数に
   `PRIVATE_PAGE_SALT` を設定します。本番と同じ URL を使うには本番と同じ値が必要です。
3. `src/data/private/ja/<pageId>/index.adoc` に原稿を作ります。
   `<pageId>` は 1 階層のディレクトリ名です。タイトルと `description` は必須で、
   `author` と `published_at` は任意です。
4. `pnpm dev:private` で起動します。別のターミナルで `pnpm private:urls` を実行し、
   表示された URL のパスを開発サーバーで開きます。

`pageId` や `PRIVATE_PAGE_SALT` を変えると、配布済みの URL が変わります。
URL 一覧は共有ログに残さないでください。

限定公開ページを含めてビルド結果を確認する場合は、次の順に実行します。
`pnpm preview` は直前の `dist/` を配信するため、途中で `pnpm build` や
`pnpm run verify` を実行すると、公開分だけに戻ります。

```sh
pnpm build:private
pnpm check:dist
pnpm preview
```

[公開分の検査と本番への反映](../README.md#変更の確認)
