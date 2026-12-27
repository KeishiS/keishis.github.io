import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
    cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync,
} from "node:fs";
import path from "node:path";
import test, { type TestContext } from "node:test";
import type { Element, Parents, Root } from "hast";
import { fromHtml } from "hast-util-from-html";
import source from "../../info.json" with { type: "json" };
import { privatePageHash } from "../../src/lib/content/private.ts";
import { searchIndexSchema } from "../../src/lib/content/schema.ts";
import { parseInfoJson } from "../../src/lib/infoSchema.ts";
import { elements, hasClass, text } from "../../src/lib/html.ts";

const salt = "-test-salt";
const hash = privatePageHash("sample", salt);
const unlisted = `ja/private/${hash}`;
const typst = spawnSync("typst", ["--version"]).status === 0;

// 実際の原稿、.env、ビルド結果を使わずに本番と同じ設定で試す。
function fixture(t: TestContext) {
    mkdirSync(".astro", { recursive: true });
    const cwd = mkdtempSync(".astro/test-");
    t.after(() => rmSync(cwd, { recursive: true, force: true }));
    for (const name of ["src", ".adocweave.json", "astro.config.ts", "tsconfig.json", "package.json"]) {
        cpSync(name, path.join(cwd, name), {
            recursive: true,
            filter: (file) => file !== path.join("src", "data"),
        });
    }

    writeArticles(cwd);

    function build({ includePrivate = false, youtube = "" } = {}) {
        const info = parseInfoJson(source);
        info.profile.social.youtube = youtube;
        writeFileSync(path.join(cwd, "info.json"), JSON.stringify(info));
        const result = spawnSync(process.execPath, [path.resolve("node_modules/astro/astro.js"), "build", "--silent"], {
            cwd,
            env: {
                ...process.env,
                ASTRO_TELEMETRY_DISABLED: "1",
                INCLUDE_PRIVATE: String(includePrivate),
                PRIVATE_PAGE_SALT: includePrivate ? salt : "",
            },
            encoding: "utf8",
        });
        assert.equal(result.status, 0, result.stderr);
        return result.stdout + result.stderr;
    }

    const dist = path.join(cwd, "dist");
    const read = (file: string) => readFileSync(path.join(dist, file), "utf8");
    const page = (dir = "") => fromHtml(read(path.join(dir, "index.html")));
    return { cwd, dist, build, read, page };
}

const post = `= Test
:description: Test page
:published_at: 2024-02-29
:revdate: 2024-03-01
:author: Example
:tags: Test

`;

function writeArticles(cwd: string) {
    function write(name: string, content: string) {
        const file = path.join(cwd, "src/data", name);
        mkdirSync(path.dirname(file), { recursive: true });
        writeFileSync(file, content);
    }

    const image = "image::assets/example.png[Example]\n";
    const sections = `
== Intro

=== Details

[source,python,linenums]
----
print(42)
----

== Summary

式 latexmath:[x^2] の例です。
`;
    write("blog/ja/sample/index.adoc", post + image + "\n<<_test,記事の先頭>>\n" + sections);
    write("blog/en/sample/index.adoc", post + image);

    // 一覧の年別表示と絞り込みを確認するため、2 年分の記事を用意する。
    const categories = ["diary", "review", "essay", "technical", "research", "review"];
    categories.forEach((category, i) => {
        const tags = category === "review" ? "Local, 読書" : "Local";
        const article = post
            .replace(":tags: Test", `:category: ${category}\n:tags: ${tags}`)
            .replace("2024-02-29", `2025-01-0${i + 1}`);
        const content = i === 0 ? article.replace(":tags:", ":featured: true\n:tags:") : article;
        write(`blog/ja/post-${i + 1}/index.adoc`, content + "検索用の本文。\n");
    });
    write("blog/ja/sample/assets/example.png", "fallback");
    write("blog/ja/sample/assets/other.png", "ja");
    write("blog/en/sample/assets/other.png", "en");
    write("private/ja/sample/index.adoc", "= Unlisted\n:description: Sample\n\nExample.\n" + sections);
    write("private/ja/sample/notes.txt", "unpublished");
    write("private/ja/sample/assets/notes.txt", "unpublished");
    write("private/ja/sample/assets/stale.pdf", "old");
    write("private/ja/sample/assets/image.png", "private");
    if (typst) write("private/ja/sample/assets/index.typ", '#set text(font: "Noto Sans JP")\n日本語の資料');
}

function hasId(root: Root, id: string) {
    return elements(root).some((node) => node.properties.id === id);
}

function hasRel(node: Element, rel: string) {
    const values = node.properties.rel;
    return Array.isArray(values) && values.includes(rel);
}

function hasLink(root: Parents, href: string, rel?: string) {
    return elements(root, "a").some((link) =>
        link.properties.href === href && (!rel || hasRel(link, rel)));
}

function englishVersion(root: Root) {
    const link = elements(root, "link").find((el) =>
        hasRel(el, "alternate") && el.properties.hrefLang === "en");
    if (!link) return undefined;
    assert.ok(typeof link.properties.href === "string");
    return new URL(link.properties.href).pathname.replace(/\/$/, "");
}

function hasFormula(root: Root) {
    return elements(root, "math").length > 0;
}

test("公開記事と限定公開記事を含むサイトの生成", async (t) => {
    const { cwd, dist, build, read, page } = fixture(t);
    const youtube = "https://www.youtube.com/@example";
    const buildLog = build({ includePrivate: true, youtube });
    const sample = page("ja/blog/sample");
    const english = page("en/blog/sample");
    const privatePage = page(unlisted);

    await t.test("ホームでは経歴の後にピックアップ記事を置き、指定のない言語では省く", () => {
        const home = page();
        assert.deepEqual(elements(home, "h2").map(text), [
            "主要業績", "経歴", "ピックアップ記事", "ポートフォリオ",
        ]);
        assert.ok(hasLink(home, "/ja/blog/post-1/"));
        assert.ok(!hasLink(home, "/ja/blog/post-2/"));
        assert.ok(!hasId(page("en"), "writing"));
    });

    await t.test("ホームに設定済みの YouTube を表示する", () => {
        assert.ok(hasLink(page(), youtube));
    });

    await t.test("日英のホームに更新履歴を表示しない", () => {
        assert.ok(!hasId(page(), "changelog"));
        assert.ok(!hasId(page("en"), "changelog"));
    });

    await t.test("限定公開の URL 一覧と CI のマスク登録を切り替える", () => {
        const script = path.resolve("scripts/print-private-urls.ts");
        const site = "https://example.org";
        function output(...args: string[]) {
            const result = spawnSync(process.execPath, [script, ...args], {
                cwd, env: { ...process.env, PRIVATE_PAGE_SALT: salt, SITE_URL: site }, encoding: "utf8",
            });
            assert.equal(result.status, 0, result.stderr);
            assert.equal(result.stderr, "");
            return result.stdout.trim();
        }
        assert.equal(output(), `ja/sample  ${site}/${unlisted}/`);
        assert.equal(output("--mask"), "::add-mask::" + hash);
    });

    await t.test("限定公開記事を検索対象から外し、公開用ファイルとログに URL を残さない", () => {
        const robots = elements(privatePage, "meta").find((el) => el.properties.name === "robots");
        assert.equal(robots?.properties.content, "noindex, nofollow");
        assert.ok(!buildLog.includes(hash));
        for (const file of [
            "index.html", "sitemap-0.xml", "ja/rss.xml", "ja/blog/index.html",
            "ja/blog/search.json", "en/blog/search.json",
        ]) {
            const content = read(file);
            assert.ok(!content.includes(hash), file);
            assert.doesNotMatch(content, /Unlisted|\/private\//, file);
        }
    });

    await t.test("限定公開の添付ファイルには配信対象の形式だけを含める", () => {
        assert.equal(read(unlisted + "/assets/image.png"), "private");
        for (const file of ["index.adoc", "notes.txt", "assets/index.typ", "assets/notes.txt", "assets/stale.pdf"]) {
            assert.ok(!existsSync(path.join(dist, unlisted, file)), file);
        }
    });

    await t.test("Typst の PDF は配信先だけに生成する", { skip: !typst && "Typst が未導入" }, () => {
        assert.ok(read(unlisted + "/assets/index.pdf").startsWith("%PDF-"));
        assert.ok(!existsSync(path.join(cwd, "src/data/private/ja/sample/assets/index.pdf")));
    });

    await t.test("英語の添付ファイルを優先し、存在しないものだけ日本語版から補う", () => {
        assert.ok(elements(english, "img").some((img) => img.properties.src === "/en/blog/sample/assets/example.png"));
        assert.equal(read("en/blog/sample/assets/example.png"), "fallback");
        assert.equal(read("en/blog/sample/assets/other.png"), "en");
    });

    await t.test("対応する記事や一覧があるときだけ、ヘッダーに言語切り替えを 1 つ表示する", () => {
        function languageLinks(doc: Root) {
            const [header] = elements(doc, "header");
            return elements(header, "a")
                .filter((link) => link.properties.hrefLang !== undefined)
                .map(({ properties }) => [properties.hrefLang, properties.href]);
        }

        assert.deepEqual(languageLinks(sample), [["en", "/en/blog/sample/"]]);
        assert.deepEqual(languageLinks(english), [["ja", "/ja/blog/sample/"]]);
        assert.equal(englishVersion(sample), "/en/blog/sample");
        for (const dir of ["blog", "blog/tag/Test", "blog/category/technical"]) {
            const listing = page("ja/" + dir);
            assert.deepEqual(languageLinks(listing), [["en", `/en/${dir}/`]]);
            assert.equal(englishVersion(listing), `/en/${dir}`);
        }
        for (const dir of ["ja/blog/post-1", "ja/blog/tag/Local", "ja/blog/category/review"]) {
            const japaneseOnly = page(dir);
            assert.deepEqual(languageLinks(japaneseOnly), [], dir);
            assert.equal(englishVersion(japaneseOnly), undefined, dir);
        }
    });

    await t.test("記事タイトルの参照先を一意に保ち、目次を見出し数で出し分ける", () => {
        assert.deepEqual(elements(sample, "h1").map((el) => el.properties.id), ["_test"]);
        assert.ok(hasLink(sample, "#_test"));
        for (const doc of [sample, privatePage]) {
            const summary = elements(doc, "h2").find((el) => el.properties.id === "_summary");
            assert.ok(summary);
            assert.equal(text(summary).trim(), "Summary");
            const toc = elements(doc, "nav").find((el) => hasClass(el, "article-toc"));
            assert.ok(toc);
            assert.ok(hasLink(toc, "#_details"));
            assert.ok(hasId(doc, "heading-actions"));
        }
        assert.ok(!elements(english, "nav").some((el) => hasClass(el, "article-toc")));
    });

    await t.test("公開範囲にかかわらず数式を生成済みの HTML に含める", () => {
        for (const doc of [sample, privatePage]) {
            assert.ok(hasFormula(doc));
            assert.deepEqual(elements(doc, "annotation").map(text), ["x^2"]);
        }
        assert.ok(!hasFormula(english));
        for (const doc of [sample, privatePage, english, page("ja/blog"), page(), page("publications")]) {
            assert.ok(!hasId(doc, "MathJax-script"));
        }
    });

    await t.test("業績と制作物は英語のまま往復でき、対応する日本語版にも移動できる", () => {
        const home = page("en");
        for (const dir of ["publications", "portfolio"]) {
            const en = page(`en/${dir}`);
            assert.ok(hasLink(home, `/en/${dir}/`));
            assert.equal(elements(en, "html")[0].properties.lang, "en");
            assert.ok(hasLink(en, "/en/"));
            assert.ok(hasLink(en, `/${dir}/`));
            assert.equal(englishVersion(page(dir)), `/en/${dir}`);
        }
        assert.equal(text(elements(page("en/publications"), "h1")[0]).trim(), "Publications");
    });

    await t.test("コードの行番号と構文色をビルド時に生成する", () => {
        for (const doc of [sample, privatePage]) {
            const spans = elements(doc, "span");
            assert.ok(spans.some((el) => el.properties.dataLine === "1"));
            assert.ok(spans.some(({ properties: { style } }) =>
                typeof style === "string" && style.includes("--shiki-token-constant")));
            for (const el of elements(doc)) {
                assert.doesNotMatch(String(el.properties.src ?? el.properties.href ?? ""), /highlight\.js|highlightjs-line-numbers/);
            }
        }
    });

    await t.test("記事内検索は設けず、各言語のブログ検索に公開記事を収録する", () => {
        for (const doc of [sample, privatePage, english]) {
            assert.ok(!hasId(doc, "article-find"));
            assert.ok(!hasId(doc, "find-bar"));
        }
        assert.ok(hasId(page("ja/blog"), "blog-search"));
        const index = searchIndexSchema.parse(JSON.parse(read("ja/blog/search.json")));
        assert.equal(index.length, 7);
        assert.ok(index[0].text.includes("検索用の本文"));
        assert.equal(searchIndexSchema.parse(JSON.parse(read("en/blog/search.json"))).length, 1);
    });

    await t.test("公開年ごとに全記事を表示し、月別ページやページ送りを生成しない", () => {
        const blog = page("ja/blog");
        const years = elements(blog, "h2").filter(({ properties: { id } }) =>
            typeof id === "string" && id.startsWith("year-"));
        assert.deepEqual(years.map((el) => el.properties.id), ["year-2025", "year-2024"]);
        assert.equal(elements(blog, "article").length, 7);
        assert.ok(hasLink(blog, "/ja/blog/sample/"));
        assert.ok(!existsSync(path.join(dist, "ja/blog/archive")));
        assert.ok(!existsSync(path.join(dist, "ja/blog/2")));
    });

    await t.test("カテゴリとタグの一覧には該当する記事だけを掲載する", () => {
        const review = page("ja/blog/category/review");
        assert.ok(hasLink(review, "/ja/blog/post-2/"));
        assert.ok(hasLink(review, "/ja/blog/post-6/"));
        assert.ok(!hasLink(review, "/ja/blog/post-1/"));
        assert.ok(hasLink(page("ja/blog/tag/読書"), "/ja/blog/post-6/"));
        assert.ok(elements(review, "a").some((link) => text(link).includes("すべての記事")));
    });

    await t.test("記事末尾には同じ言語の前後の記事だけを案内する", () => {
        const doc = page("ja/blog/post-3");
        assert.ok(hasLink(doc, "/ja/blog/post-2/", "prev"));
        assert.ok(hasLink(doc, "/ja/blog/post-4/", "next"));
        assert.ok(!hasLink(doc, "/ja/blog/post-6/"));
        assert.doesNotMatch(text(elements(doc, "main")[0]), /関連記事|すべての記事/);
        assert.doesNotMatch(text(elements(english, "main")[0]), /Related posts|All Posts/);
    });

    await t.test("公開分だけを再生成すると限定公開記事と未設定の YouTube が残らない", () => {
        build();
        assert.doesNotMatch(read("index.html"), /youtube\.com/);
        assert.ok(!existsSync(path.join(dist, "ja/private")));
    });
});
