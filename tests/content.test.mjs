import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
    cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync,
} from "node:fs";
import path from "node:path";
import test from "node:test";
import { fromHtml } from "hast-util-from-html";
import { articleFromFile } from "../src/lib/content/articles.ts";
import { privatePageHash } from "../src/lib/content/private.ts";
import { elements, text } from "./html.mjs";

const hash = "5f1ad945afbfa6e0af3c";
const salt = "-test-salt";
const unlisted = `ja/private/${hash}`;

test("発行済みの限定公開 URL と同じ規則でハッシュを生成する", () => {
    assert.equal(privatePageHash("sample", salt), hash);
});

test("未対応の言語と限定公開記事の階層の誤りを拒否する", () => {
    assert.throws(() => articleFromFile("blog", "src/data/blog/fr/sample/index.adoc"));
    assert.throws(() => articleFromFile("private", "src/data/private/ja/a/b/index.adoc"));
});

test("一覧、検索データ、添付ファイルと URL が競合する公開記事を拒否する", () => {
    const post = (slug) => articleFromFile("blog", `src/data/blog/ja/${slug}/index.adoc`);
    for (const slug of [
        "tag/test", "category/review", "search.json",
        "guide/assets/photo", "guide/og.png", "guide/index.html",
    ]) {
        assert.throws(() => post(slug), slug);
    }
    assert.equal(post("2").url, "/ja/blog/2/");
    assert.equal(post("archive/2025").url, "/ja/blog/archive/2025/");
    assert.equal(post("guide/part-2").url, "/ja/blog/guide/part-2/");
    assert.equal(post("2025/sample").url, "/ja/blog/2025/sample/");
});

// 実際の原稿、.env、ビルド結果を使わずに本番と同じ設定で試す。
function fixture(t) {
    mkdirSync(".astro", { recursive: true });
    const cwd = mkdtempSync(".astro/test-");
    t.after(() => rmSync(cwd, { recursive: true, force: true }));
    for (const name of ["src", ".adocweave.toml", "astro.config.mjs", "tsconfig.json", "info.json", "package.json"]) {
        cpSync(name, path.join(cwd, name), {
            recursive: true,
            filter: (file) => file !== path.join("src", "data"),
        });
    }

    function write(name, content) {
        const file = path.join(cwd, "src/data", name);
        mkdirSync(path.dirname(file), { recursive: true });
        writeFileSync(file, content);
    }

    function astro(command, includePrivate = false) {
        return spawnSync(process.execPath, [path.resolve("node_modules/astro/astro.js"), command, "--silent"], {
            cwd,
            env: {
                ...process.env,
                ASTRO_TELEMETRY_DISABLED: "1",
                INCLUDE_PRIVATE: String(includePrivate),
                PRIVATE_PAGE_SALT: includePrivate ? salt : "",
            },
            encoding: "utf8",
        });
    }

    function setYoutube(url) {
        const file = path.join(cwd, "info.json");
        const info = JSON.parse(readFileSync(file, "utf8"));
        info.profile.social.youtube = url;
        writeFileSync(file, JSON.stringify(info));
    }

    const dist = path.join(cwd, "dist");
    const read = (file) => readFileSync(path.join(dist, file), "utf8");
    const page = (dir = "") => fromHtml(read(path.join(dir, "index.html")));
    return { cwd, dist, write, astro, setYoutube, read, page };
}

const post = `= Test
:description: Test page
:published_at: 2024-02-29
:revdate: 2024-03-01
:author: Example
:tags: Test

`;

function writeArticles(write) {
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

    // 以前はページが分かれていた 7 件を、2 年分に分けて表示する。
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
}

function hasId(root, id) {
    return elements(root).some((node) => node.properties.id === id);
}

function hasLink(root, href, rel) {
    return elements(root, "a").some(({ properties }) =>
        properties.href === href && (!rel || properties.rel?.includes(rel)));
}

function englishVersion(root) {
    const link = elements(root, "link").find(({ properties }) =>
        properties.rel?.includes("alternate") && properties.hrefLang === "en");
    return link && new URL(link.properties.href).pathname.replace(/\/$/, "");
}

function hasFormula(root) {
    return elements(root, "math").length > 0;
}

test("公開記事と限定公開記事を含むサイトの生成", async (t) => {
    const { cwd, dist, write, astro, setYoutube, read, page } = fixture(t);
    const youtube = "https://www.youtube.com/@example";
    writeArticles(write);
    setYoutube(youtube);
    const typst = spawnSync("typst", ["--version"]).status === 0;
    if (typst) write("private/ja/sample/assets/index.typ", '#set text(font: "Noto Sans JP")\n日本語の資料');

    const full = astro("build", true);
    assert.equal(full.status, 0, full.stderr);
    const sample = page("ja/blog/sample");
    const english = page("en/blog/sample");
    const privatePage = page(unlisted);

    await t.test("ホームで選択した代表記事と設定済みの YouTube を表示する", () => {
        const home = page();
        assert.ok(hasId(home, "writing"));
        assert.ok(hasLink(home, "/ja/blog/post-1/"));
        assert.ok(!hasLink(home, "/ja/blog/post-2/"));
        assert.ok(!hasId(page("en"), "writing"));
        assert.ok(hasLink(home, youtube));
    });

    await t.test("日英のホームに更新履歴を表示しない", () => {
        assert.ok(!hasId(page(), "changelog"));
        assert.ok(!hasId(page("en"), "changelog"));
    });

    await t.test("CI のマスク登録では限定公開の URL や原稿名を出力しない", () => {
        const script = path.resolve("scripts/print-private-urls.mjs");
        const result = spawnSync(process.execPath, [script, "--mask"], {
            cwd, env: { ...process.env, PRIVATE_PAGE_SALT: salt }, encoding: "utf8",
        });
        assert.equal(result.status, 0, result.stderr);
        assert.equal(result.stdout.trim(), "::add-mask::" + hash);
    });

    await t.test("限定公開記事を検索対象から外し、公開用ファイルとログに URL を残さない", () => {
        const robots = elements(privatePage, "meta").find((el) => el.properties.name === "robots");
        assert.equal(robots.properties.content, "noindex, nofollow");
        assert.ok(!(full.stdout + full.stderr).includes(hash));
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

    await t.test("対応する英語版が実在する記事と一覧だけに翻訳先を示す", () => {
        assert.equal(englishVersion(sample), "/en/blog/sample");
        for (const dir of ["blog", "blog/tag/Test", "blog/category/technical"]) {
            assert.equal(englishVersion(page("ja/" + dir)), `/en/${dir}`);
        }
        for (const dir of ["ja/blog/post-1", "ja/blog/tag/Local", "ja/blog/category/review"]) {
            assert.equal(englishVersion(page(dir)), undefined, dir);
        }
    });

    await t.test("記事タイトルの参照先を一意に保ち、目次を見出し数で出し分ける", () => {
        assert.deepEqual(elements(sample, "h1").map((el) => el.properties.id), ["_test"]);
        assert.ok(hasLink(sample, "#_test"));
        for (const doc of [sample, privatePage]) {
            const summary = elements(doc, "h2").find((el) => el.properties.id === "_summary");
            assert.equal(text(summary).trim(), "Summary");
            const toc = elements(doc, "nav").find((el) => el.properties.className?.includes("article-toc"));
            assert.ok(hasLink(toc, "#_details"));
            assert.ok(hasId(doc, "heading-actions"));
        }
        assert.ok(!elements(english, "nav").some((el) => el.properties.className?.includes("article-toc")));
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
            assert.ok(spans.some((el) => el.properties.style?.includes("--shiki-token-constant")));
            for (const el of elements(doc)) {
                assert.doesNotMatch(el.properties.src ?? el.properties.href ?? "", /highlight\.js|highlightjs-line-numbers/);
            }
        }
    });

    await t.test("記事内検索は設けず、各言語のブログ検索に公開記事を収録する", () => {
        for (const doc of [sample, privatePage, english]) {
            assert.ok(!hasId(doc, "article-find"));
            assert.ok(!hasId(doc, "find-bar"));
        }
        assert.ok(hasId(page("ja/blog"), "blog-search"));
        const index = JSON.parse(read("ja/blog/search.json"));
        assert.equal(index.length, 7);
        assert.ok(index[0].text.includes("検索用の本文"));
        assert.equal(JSON.parse(read("en/blog/search.json")).length, 1);
    });

    await t.test("公開年ごとに全記事を表示し、月別ページやページ送りを生成しない", () => {
        const blog = page("ja/blog");
        const years = elements(blog, "h2").filter((el) => el.properties.id?.startsWith("year-"));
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
        setYoutube("");
        const publicOnly = astro("build");
        assert.equal(publicOnly.status, 0, publicOnly.stderr);
        assert.doesNotMatch(read("index.html"), /youtube\.com/);
        assert.ok(!existsSync(path.join(dist, "ja/private")));
    });
});
