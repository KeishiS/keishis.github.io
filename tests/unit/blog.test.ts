import assert from "node:assert/strict";
import test from "node:test";
import { fromHtml } from "hast-util-from-html";
import { articleFromFile } from "../../src/lib/content/articles.ts";
import { convertArticle } from "../../src/lib/asciidoc.ts";
import { searchPosts } from "../../src/lib/search.ts";
import { children, elements, hasClass, text } from "../../src/lib/html.ts";

const article = articleFromFile("blog", "src/data/blog/ja/example/index.adoc");

test("目次と参考文献のリンクが、明示した見出し ID と文献ラベルに一致する", async () => {
    const { bodyHtml, headings, titleId } = await convertArticle(`= テスト
:topic: 研究

[#intro]
== {topic}の *背景*

文献 <<ref>> と <<ref,別名>> を参照。

=== 方法

==== 詳細

===== 事例

====== 補足

[bibliography]
== 参考文献

* [[[ref,Smith & Lee 2025]]] A sample article.
`, article, console);
    assert.equal(titleId, "_テスト");
    const root = fromHtml(bodyHtml, { fragment: true });
    assert.equal(elements(root, "h1").length, 0);
    const [detail] = elements(root, "h6");
    assert.equal(detail.properties.id, "_補足");
    assert.equal(text(detail), "補足");
    assert.deepEqual(headings.map((h) => h.text), ["研究の 背景", "方法", "参考文献"]);
    assert.equal(headings[0].id, "intro");
    for (const heading of headings) {
        const target = elements(root, `h${heading.level}`).find((el) => el.properties.id === heading.id);
        assert.ok(target, heading.id);
        assert.equal(text(target), heading.text);
    }

    const label = elements(root, "span").find((el) => hasClass(el, "bibliography-anchor"));
    assert.ok(label);
    assert.equal(label.properties.id, "ref");
    assert.equal(text(label), "[Smith & Lee 2025]");
    const links = elements(root, "a");
    const references = links.filter((link) => link.properties.href === "#ref");
    const backrefs = links.filter((link) => hasClass(link, "bibliography-backref"));
    assert.deepEqual(references.map(text), [text(label), "別名"]);
    assert.deepEqual(backrefs.map((link) => link.properties.href), references.map((link) => "#" + link.properties.id));
});

test("全文検索は全角・半角と英字の大小を区別せず、すべての語がある記事を返す", () => {
    const entry = { title: "書評", description: "感想", keywords: "本", text: "Julia の入門書" };
    const posts = [
        { ...entry, url: "/body/" },
        { ...entry, url: "/title/", title: "Julia の本", text: "紹介" },
        { ...entry, url: "/other/", text: "別の記事" },
    ];
    assert.deepEqual(searchPosts(posts, "本　ＪＵＬＩＡ").map((item) => item.url), ["/title/", "/body/"]);
    assert.equal(searchPosts(posts, "入門書")[0].excerpt, entry.text);
    assert.deepEqual(searchPosts(posts, "  "), []);
    assert.deepEqual(searchPosts(posts, "感想.*"), []);
});

test("和文と英単語の境界に空白のない検索でも、表記を整えた記事が見つかる", () => {
    const posts = [{
        title: "研究者のための AI エージェント",
        description: "", keywords: "", text: "研究での AI の利用例です。", url: "/example/",
    }];
    const matches = searchPosts(posts, "研究者のためのAIエージェント");
    assert.equal(matches.length, 1);
    assert.deepEqual(matches, searchPosts(posts, "研究者のための AI エージェント"));
    assert.equal(searchPosts(posts, "AIの利用例")[0].excerpt, posts[0].text);
});

test("和文とリンクの間の半角スペースを保ち、改行で区切った場合は詰める", async () => {
    const { bodyHtml } = await convertArticle(`= テスト

これは https://example.org/[GitHub] の例です。
ツールは https://example.org/[#Astro#] です。
次に、
https://example.org/[Julia] を使います。
詳しくは
https://example.org/[公式サイト]を参照してください。
`, article, console);
    const [paragraph] = children(fromHtml(bodyHtml, { fragment: true }), "p");
    assert.equal(text(paragraph), "これは GitHub の例です。ツールは Astro です。次に、Julia を使います。詳しくは公式サイトを参照してください。");
    const links = elements(paragraph, "a");
    assert.deepEqual(links.map(text), ["GitHub", "Astro", "Julia", "公式サイト"]);
    assert.ok(links.every((link) => link.properties.href === "https://example.org/"));
    assert.deepEqual(children(links[1], "mark").map(text), ["Astro"]);
});

test("本文で属性が変わっても記事情報にはヘッダー末尾の展開済みの値を使う", async () => {
    const data = await convertArticle(`= 読書記録
:category: diary
:subject: 本
:description: {subject}の感想

== 本文

:category: review

現在の値は {category} です。
`, article, console);
    assert.ok("category" in data);
    assert.equal(data.category, "diary");
    assert.equal(data.description, "本の感想");
    assert.match(text(fromHtml(data.bodyHtml, { fragment: true })), /現在の値は review です/);
});

test("検索用の本文から題名だけを除き、同じ文字列の節見出しと段落は残す", async () => {
    const data = await convertArticle("= *読書記録*\n\n[#notes]\n== 読書記録\n\n読書記録\n", article, console);
    assert.ok("searchText" in data);
    assert.equal(data.title, "読書記録");
    assert.equal(data.searchText, "読書記録 読書記録");
});

test("LaTeX の指定を数式に反映し、タイトル付きの段落で role と ID を維持する", async () => {
    const { bodyHtml } = await convertArticle(`= 数式
:stem: latexmath

[#lead.lead]
.要点
式 stem:[x^2] です。

[stem]
++++
x^2
++++
`, article, console);
    const root = fromHtml(bodyHtml, { fragment: true });
    const [lead] = children(root, "div");
    assert.equal(lead.properties.id, "lead");
    assert.ok(hasClass(lead, "titled-block"));
    assert.ok(hasClass(lead, "role-lead"));
    const formulas = elements(root, "math");
    assert.equal(formulas.length, 2);
    assert.equal(formulas[1].properties.display, "block");
    assert.deepEqual(elements(lead, "annotation").map(text), ["x^2"]);
    assert.deepEqual(elements(root, "annotation").map(text), ["x^2", "x^2"]);
});

test("日本語と絵文字を含む診断を 1 始まりの行番号と UTF-16 の列番号で一度だけ報告する", async () => {
    const warnings: string[] = [];
    await convertArticle("= T\r\n\r\nあ😀 <<missing>>\r\n", article, {
        ...console,
        warn: (message: string) => warnings.push(message),
    });
    assert.equal(warnings.length, 1);
    assert.ok(warnings[0].startsWith("ja/example/index.adoc:3:7: [unresolved-cross-reference]"));
});

test("キー、ボタン、メニューを通常のコードや数式と区別して表示する", async () => {
    const data = await convertArticle(`= 操作
:stem: latexmath

.\`editor.txt\` の編集
kbd:[Ctrl+C] で stem:[x^2] をコピーし、
kbd:[Ctrl+V] で \`note.txt\` に貼り付けます。

menu:ファイル[保存] を選ぶか、
btn:[保存] を押します。
`, article, console);
    const root = fromHtml(data.bodyHtml, { fragment: true });
    assert.deepEqual(elements(root, "kbd").map(text), ["Ctrl+C", "Ctrl+V"]);
    const spans = elements(root, "span");
    assert.deepEqual(spans.filter((el) => hasClass(el, "button")).map(text), ["保存"]);
    assert.deepEqual(spans.filter((el) => hasClass(el, "menu")).map(text), ["ファイル › 保存"]);
    assert.deepEqual(elements(root, "code").map(text), ["editor.txt", "note.txt"]);
    assert.deepEqual(elements(root, "annotation").map(text), ["x^2"]);
    assert.ok("searchText" in data);
    assert.match(data.searchText, /Ctrl\+V/);
});

test("ドル記号とコードはそのまま表示し、不正な LaTeX は変換時に拒否する", async () => {
    const render = (body: string) => convertArticle("= Test\n\n" + body + "\n", article, console);
    const { bodyHtml } = await render("$HOME と $PATH と `$x$`。\n\n[source,text]\n----\n$y$\n----");
    const root = fromHtml(bodyHtml, { fragment: true });
    assert.equal(elements(root, "math").length, 0);
    assert.match(text(root), /\$HOME と \$PATH と \$x\$/);
    assert.deepEqual(elements(root, "code").map(text), ["$x$", "$y$\n"]);
    await assert.rejects(render("式 latexmath:[\\badCommand{x}] の例。"), /KaTeX parse error/);
});

test("画像の追加前でも開発時は URL を出力し、ビルドでは不足を報告する", async () => {
    const source = "= Test\n\nimage::assets/missing.png[Example]\n";
    const { bodyHtml } = await convertArticle(source, article, console, { dev: true });
    const [image] = elements(fromHtml(bodyHtml, { fragment: true }), "img");
    assert.equal(image.properties.src, "/ja/blog/example/assets/missing.png");
    await assert.rejects(convertArticle(source, article, console), /resource not found: assets\/missing.png/);
    await assert.rejects(convertArticle(source.replace("assets/", "../"), article, console, { dev: true }),
        /resource not found/);
});

test("チェックリストの状態に日英の読み上げ用ラベルを付ける", async () => {
    for (const [lang, done, todo] of [["ja", "完了", "未完了"], ["en", "Completed", "Not completed"]]) {
        const localized = articleFromFile("blog", `src/data/blog/${lang}/example/index.adoc`);
        const { bodyHtml } = await convertArticle("= Tasks\n\n* [x] A\n* [ ] B\n", localized, console);
        const items = elements(fromHtml(bodyHtml, { fragment: true }), "li");
        assert.deepEqual(items.map((item) => text(item).trim()), ["A", "B"]);
        const markers = items.map((item) => children(item, "span")[0].properties);
        assert.deepEqual(markers.map((m) => [m.role, m.ariaLabel, m.dataChecked]), [
            ["img", done, "true"],
            ["img", todo, "false"],
        ]);
    }
});
