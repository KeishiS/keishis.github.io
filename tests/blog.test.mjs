import assert from "node:assert/strict";
import test from "node:test";
import { fromHtml } from "hast-util-from-html";
import { articleFromFile } from "../src/lib/content/articles.ts";
import { articleHeadings } from "../src/lib/content/metadata.ts";
import { convertArticle } from "../src/lib/asciidoc.ts";
import { searchPosts } from "../src/lib/search.ts";
import { children, elements, text } from "./html.mjs";

test("目次と参考文献のリンクが、明示した見出し ID と文献ラベルに一致する", async () => {
    const article = articleFromFile("blog", "src/data/blog/ja/example/index.adoc");
    const { html, document, titleId } = await convertArticle(`= テスト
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
    const root = fromHtml(html, { fragment: true });
    assert.equal(elements(root, "h1").length, 0);
    const [detail] = elements(root, "h6");
    assert.equal(detail.properties.id, "_補足");
    assert.equal(text(detail), "補足");
    const headings = articleHeadings(document);
    assert.deepEqual(headings.map((h) => h.text), ["研究の 背景", "方法", "参考文献"]);
    assert.equal(headings[0].id, "intro");
    for (const heading of headings) {
        const target = elements(root, `h${heading.level}`).find((el) => el.properties.id === heading.id);
        assert.equal(text(target), heading.text);
    }

    const [label] = elements(root, "span").filter((el) => el.properties.className?.includes("bibliography-anchor"));
    assert.equal(label.properties.id, "ref");
    assert.equal(text(label), "[Smith & Lee 2025]");
    const links = elements(root, "a");
    const references = links.filter((link) => link.properties.href === "#ref");
    const backrefs = links.filter((link) => link.properties.className?.includes("bibliography-backref"));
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

test("和文と英字のリンクの間に半角スペースを保ち、句読点の直後には補わない", async () => {
    const article = articleFromFile("blog", "src/data/blog/ja/example/index.adoc");
    const { html } = await convertArticle(`= テスト

これは https://example.org/[GitHub] の例です。
ツールは https://example.org/[#Astro#] です。
次に、 https://example.org/[Julia] を使います。
詳しくは https://example.org/[公式サイト]を参照してください。
`, article, console);
    const [paragraph] = children(fromHtml(html, { fragment: true }), "p");
    assert.equal(text(paragraph), "これは GitHub の例です。ツールは Astro です。次に、Julia を使います。詳しくは公式サイトを参照してください。");
    const links = elements(paragraph, "a");
    assert.deepEqual(links.map(text), ["GitHub", "Astro", "Julia", "公式サイト"]);
    assert.ok(links.every((link) => link.properties.href === "https://example.org/"));
    assert.deepEqual(children(links[1], "mark").map(text), ["Astro"]);
});

test("本文で属性が変わっても記事情報にはヘッダー末尾の展開済みの値を使う", async () => {
    const article = articleFromFile("blog", "src/data/blog/ja/example/index.adoc");
    const { attributes, html } = await convertArticle(`= 読書記録
:category: diary
:subject: 本
:description: {subject}の感想

== 本文

:category: review

現在の値は {category} です。
`, article, console);
    assert.equal(attributes.get("category"), "diary");
    assert.equal(attributes.get("description"), "本の感想");
    assert.match(text(fromHtml(html, { fragment: true })), /現在の値は review です/);
});

test("LaTeX の指定を数式に反映し、タイトル付きの段落で role と ID を維持する", async () => {
    const article = articleFromFile("blog", "src/data/blog/ja/example/index.adoc");
    const { html } = await convertArticle(`= 数式
:stem: latexmath

[#lead.lead]
.要点
式 stem:[x^2] です。

[stem]
++++
x^2
++++
`, article, console);
    const root = fromHtml(html, { fragment: true });
    const [lead] = children(root, "div");
    assert.equal(lead.properties.id, "lead");
    assert.ok(lead.properties.className.includes("titled-block"));
    assert.ok(lead.properties.className.includes("role-lead"));
    const formulas = elements(root, "math");
    assert.equal(formulas.length, 2);
    assert.equal(formulas[1].properties.display, "block");
    assert.deepEqual(elements(lead, "annotation").map(text), ["x^2"]);
    assert.deepEqual(elements(root, "annotation").map(text), ["x^2", "x^2"]);
});

test("日本語と絵文字を含む診断を1始まりの行と UTF-16 列で一度だけ報告する", async () => {
    const article = articleFromFile("blog", "src/data/blog/ja/example/index.adoc");
    const warnings = [];
    await convertArticle("= T\r\n\r\nあ😀 <<missing>>\r\n", article, {
        ...console,
        warn: (message) => warnings.push(message),
    });
    assert.equal(warnings.length, 1);
    assert.ok(warnings[0].startsWith("ja/example/index.adoc:3:7: [unresolved-cross-reference]"));
});

test("ショートカットの段落だけに kbd を使い、タイトルのコードと数式を保つ", async () => {
    const article = articleFromFile("blog", "src/data/blog/ja/example/index.adoc");
    const { html, document } = await convertArticle(`= 操作
:stem: latexmath

[.shortcuts]
.\`editor.txt\` の編集
\`Ctrl+C\` で stem:[x^2] をコピーし、\`Ctrl+V\` で貼り付けます。

通常の \`Ctrl+C\` の例。
`, article, console);
    const root = fromHtml(html, { fragment: true });
    assert.deepEqual(elements(root, "kbd").map(text), ["Ctrl+C", "Ctrl+V"]);
    const code = elements(root, "code");
    assert.deepEqual(code.map(text), ["editor.txt", "Ctrl+C"]);
    assert.deepEqual(elements(root, "annotation").map(text), ["x^2"]);
    assert.match(document.searchableText.text, /Ctrl\+V/);
});

test("ドル記号とコードはそのまま表示し、不正な LaTeX は変換時に拒否する", async () => {
    const article = articleFromFile("blog", "src/data/blog/ja/example/index.adoc");
    const render = (body) => convertArticle("= Test\n\n" + body + "\n", article, console);
    const { html } = await render("$HOME と $PATH と `$x$`。\n\n[source,text]\n----\n$y$\n----");
    const root = fromHtml(html, { fragment: true });
    assert.equal(elements(root, "math").length, 0);
    assert.match(text(root), /\$HOME と \$PATH と \$x\$/);
    assert.deepEqual(elements(root, "code").map(text), ["$x$", "$y$\n"]);
    await assert.rejects(render("式 latexmath:[\\badCommand{x}] の例。"), /KaTeX parse error/);
});

test("画像の追加前でも開発時は URL を出力し、ビルドでは不足を報告する", async () => {
    const article = articleFromFile("blog", "src/data/blog/ja/example/index.adoc");
    const source = "= Test\n\nimage::assets/missing.png[Example]\n";
    const { html } = await convertArticle(source, article, console, { dev: true });
    const [image] = elements(fromHtml(html, { fragment: true }), "img");
    assert.equal(image.properties.src, "/ja/blog/example/assets/missing.png");
    await assert.rejects(convertArticle(source, article, console), /resource not found: assets\/missing.png/);
    await assert.rejects(convertArticle(source.replace("assets/", "../"), article, console, { dev: true }),
        /resource not found/);
});

test("チェックリストの状態に日英の読み上げ用ラベルを付ける", async () => {
    for (const [lang, done, todo] of [["ja", "完了", "未完了"], ["en", "Completed", "Not completed"]]) {
        const article = articleFromFile("blog", `src/data/blog/${lang}/example/index.adoc`);
        const { html } = await convertArticle("= Tasks\n\n* [x] A\n* [ ] B\n", article, console);
        const items = elements(fromHtml(html, { fragment: true }), "li");
        assert.deepEqual(items.map((item) => text(item).trim()), ["A", "B"]);
        const markers = items.map((item) => children(item, "span")[0].properties);
        assert.deepEqual(markers.map((m) => [m.role, m.ariaLabel, m.dataChecked]), [
            ["img", done, "true"],
            ["img", todo, "false"],
        ]);
    }
});
