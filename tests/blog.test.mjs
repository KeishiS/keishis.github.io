import assert from "node:assert/strict";
import test from "node:test";
import { articleFromFile } from "../src/lib/content/articles.ts";
import { articleHeadings } from "../src/lib/content/metadata.ts";
import { convertArticle } from "../src/lib/asciidoc.ts";
import { searchPosts } from "../src/lib/search.ts";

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
    assert.doesNotMatch(html, /<h1\b/);
    assert.match(html, /<h6 id="_補足">補足<\/h6>/);
    assert.match(html, /href="#ref" id="_bibliography_ref_\d+">別名<\/a>/);
    const headings = articleHeadings(document);
    assert.deepEqual(headings.map((h) => h.text), ["研究の 背景", "方法", "参考文献"]);
    assert.equal(headings[0].id, "intro");
    for (const { id, level } of headings) assert.ok(html.includes(`<h${level} id="${id}">`));
    assert.match(html, /href="#ref" id="_bibliography_ref_\d+">\[Smith &amp; Lee 2025\]<\/a>/);
    assert.ok(html.includes('class="bibliography-anchor">[Smith &amp; Lee 2025]</span>'));
    assert.match(html, /class="bibliography-backref" href="#_bibliography_ref_\d+"/);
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
    assert.ok(html.includes('これは <a href="https://example.org/">GitHub</a> の例です。'));
    assert.ok(html.includes('ツールは <a href="https://example.org/"><mark>Astro</mark></a> です。'));
    assert.ok(html.includes('次に、<a href="https://example.org/">Julia</a> を使います。'));
    assert.ok(html.includes('詳しくは<a href="https://example.org/">公式サイト</a>を参照してください。'));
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
    assert.match(html, /現在の値は review です/);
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
    assert.match(html, /<div [^>]*class="titled-block role-lead"[^>]*>/);
    assert.match(html, /id="lead"/);
    assert.match(html, /<code class="math-latex"[^>]*data-math-display="inline"/);
    assert.match(html, /<pre class="math-latex"[^>]*data-math-display="block"/);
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

test("ショートカットの段落だけに kbd を使い、通常のコードと数式を保つ", async () => {
    const article = articleFromFile("blog", "src/data/blog/ja/example/index.adoc");
    const { html, document } = await convertArticle(`= 操作
:stem: latexmath

[.shortcuts]
\`Ctrl+C\` で stem:[x^2] をコピーし、\`Ctrl+V\` で貼り付けます。

通常の \`Ctrl+C\` の例。
`, article, console);
    assert.match(html, /<kbd>Ctrl\+C<\/kbd>.*<kbd>Ctrl\+V<\/kbd>/);
    assert.match(html, /<code class="math-latex"[^>]*>x\^2<\/code>/);
    assert.match(html, /<code>Ctrl\+C<\/code>/);
    assert.match(document.searchableText.text, /Ctrl\+V/);
});

test("チェックリストの状態に日英の読み上げ用ラベルを付ける", async () => {
    for (const [lang, done, todo] of [["ja", "完了", "未完了"], ["en", "Completed", "Not completed"]]) {
        const article = articleFromFile("blog", `src/data/blog/${lang}/example/index.adoc`);
        const { html } = await convertArticle("= Tasks\n\n* [x] A\n* [ ] B\n", article, console);
        assert.ok(html.includes(`role="img" aria-label="${done}" data-checked="true"></span> A`));
        assert.ok(html.includes(`role="img" aria-label="${todo}" data-checked="false"></span> B`));
        assert.doesNotMatch(html, /[☑☐]/);
    }
});
