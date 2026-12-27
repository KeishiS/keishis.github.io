import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
    cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync,
} from "node:fs";
import path from "node:path";
import test from "node:test";
import { articleFromFile } from "../src/lib/content/articles.ts";
import { privatePageHash } from "../src/lib/content/private.ts";

const hash = "5f1ad945afbfa6e0af3c";
const salt = "-test-salt";

test("発行済みの限定公開 URL と同じ規則でハッシュを生成する", () => {
    assert.equal(privatePageHash("sample", salt), hash);
});

test("未対応の言語と限定公開記事の階層の誤りを拒否する", () => {
    assert.throws(() => articleFromFile("blog", "src/data/blog/fr/sample/index.adoc"));
    assert.throws(() => articleFromFile("private", "src/data/private/ja/a/b/index.adoc"));
});

// 実際の原稿、.env、ビルド結果を使わずに本番と同じ設定で試す。
function fixture(t) {
    mkdirSync(".astro", { recursive: true });
    const cwd = mkdtempSync(".astro/test-");
    t.after(() => rmSync(cwd, { recursive: true, force: true }));
    for (const name of ["src", ".adocweave.toml", "astro.config.mjs", "tsconfig.json", "info.json", "CHANGELOG.toml", "package.json"]) {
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

    return { cwd, write, astro };
}

const post = `= Test
:description: Test page
:published_at: 2024-02-29
:revdate: 2024-03-01
:author: Example
:tags: Test

image::assets/example.png[Example]
`;

test("実在しない公開日はスキーマ検証で拒否する", (t) => {
    const { write, astro } = fixture(t);
    write("blog/ja/sample/index.adoc", post.replace("2024-02-29", "2025-02-29"));
    write("blog/ja/sample/assets/example.png", "example");
    const { status, stderr } = astro("sync");
    assert.notEqual(status, 0);
    assert.match(stderr, /publishedAt/);
});

test("未知のカテゴリでは一覧や検索用データを生成しない", (t) => {
    const { write, astro } = fixture(t);
    write("blog/ja/sample/index.adoc", post.split("image::")[0].replace(":tags: Test", ":category: typo"));
    const result = astro("sync");
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /category/);
});

test("公開範囲、記事の分類と移動、検索、添付ファイル、再ビルド時の削除", (t) => {
    const { cwd, write, astro } = fixture(t);
    const dist = path.join(cwd, "dist");
    const read = (file) => readFileSync(path.join(dist, file), "utf8");
    const unlisted = `ja/private/${hash}`;
    const sections = "\n== Intro\n\n=== Details\n\n[source,python,linenums]\n----\nprint(42)\n----\n\n== Summary\n";
    write("blog/ja/sample/index.adoc", post + "\n<<_test,記事の先頭>>\n" + sections);
    write("blog/en/sample/index.adoc", post);
    const categories = ["diary", "review", "essay", "technical", "research", "review"];
    categories.forEach((category, i) => {
        const tags = category === "review" ? "Local, 読書" : "Local";
        const article = post.split("image::")[0]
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
    const typst = spawnSync("typst", ["--version"]).status === 0;
    if (!typst) t.diagnostic("Typst がないため PDF の検査を省略します。");
    if (typst) write("private/ja/sample/assets/index.typ", "Sample");

    const profileFile = path.join(cwd, "info.json");
    const info = JSON.parse(readFileSync(profileFile, "utf8"));
    info.profile.social.youtube = "https://www.youtube.com/@example";
    writeFileSync(profileFile, JSON.stringify(info));

    const full = astro("build", true);
    assert.equal(full.status, 0, full.stderr);
    assert.ok(!(full.stdout + full.stderr).includes(hash));
    const home = read("index.html");
    assert.match(home, /id="writing"/);
    assert.ok(home.includes('href="/ja/blog/post-1/"'));
    assert.ok(!home.includes('href="/ja/blog/post-2/"'));
    assert.doesNotMatch(read("en/index.html"), /id="writing"/);
    assert.ok(home.includes('href="https://www.youtube.com/@example"'));
    assert.doesNotMatch(home, /Unlisted/);
    assert.match(read(unlisted + "/index.html"), /noindex, nofollow/);
    assert.equal(read(unlisted + "/assets/image.png"), "private");
    for (const file of ["index.adoc", "notes.txt", "assets/index.typ", "assets/notes.txt", "assets/stale.pdf"]) {
        assert.ok(!existsSync(path.join(dist, unlisted, file)), file);
    }
    if (typst) {
        assert.ok(read(unlisted + "/assets/index.pdf").startsWith("%PDF-"));
        assert.ok(!existsSync(path.join(cwd, "src/data/private/ja/sample/assets/index.pdf")));
    }
    for (const file of ["sitemap-0.xml", "ja/blog/index.html", "ja/rss.xml"]) {
        assert.doesNotMatch(read(file), /\/private\/|Unlisted/);
    }
    for (const file of ["ja/blog/post-1/index.html", "ja/blog/tag/Local/index.html", "ja/blog/2/index.html"]) {
        assert.doesNotMatch(read(file), /hreflang="en"/);
    }
    const sample = read("ja/blog/sample/index.html");
    for (const html of [sample, read(unlisted + "/index.html")]) {
        assert.match(html, /<h2 id="_summary">Summary<\/h2>/);
        assert.match(html, /class="article-toc"/);
        assert.match(html, /href="#_details"/);
        assert.doesNotMatch(html, /article-find|find-bar/);
        assert.match(html, /id="heading-actions"/);
        assert.match(html, /data-line="1"/);
        assert.match(html, /--shiki-token-constant/);
        assert.doesNotMatch(html, /highlight\.js|highlightjs-line-numbers/);
    }
    assert.doesNotMatch(read("en/blog/sample/index.html"), /class="article-toc"|article-find/);
    assert.match(read("ja/blog/index.html"), /id="blog-search"/);
    assert.match(sample, /hreflang="en"/);
    assert.equal(sample.match(/<h1\b/g)?.length, 1);
    assert.match(sample, /<h1 id="_test"/);
    assert.match(sample, /href="#_test"/);
    assert.ok(read("en/blog/sample/index.html").includes("/en/blog/sample/assets/example.png"));
    assert.equal(read("en/blog/sample/assets/example.png"), "fallback");
    assert.equal(read("en/blog/sample/assets/other.png"), "en");

    const index = JSON.parse(read("ja/blog/search.json"));
    assert.equal(index.length, 7);
    assert.ok(index[0].text.includes("検索用の本文"));
    assert.equal(JSON.parse(read("en/blog/search.json")).length, 1);
    for (const file of ["ja/blog/search.json", "en/blog/search.json", "ja/blog/archive/index.html"]) {
        assert.ok(!read(file).includes(hash));
        assert.doesNotMatch(read(file), /Unlisted|private\//);
    }
    const review = read("ja/blog/category/review/index.html");
    assert.ok(review.includes("/ja/blog/post-2/") && review.includes("/ja/blog/post-6/"));
    assert.ok(!review.includes("/ja/blog/post-1/"));
    assert.doesNotMatch(review, /hreflang="en"/);
    assert.ok(read("ja/blog/tag/読書/index.html").includes("/ja/blog/post-6/"));
    assert.ok(read("ja/blog/archive/2025/01/index.html").includes("/ja/blog/post-6/"));
    assert.ok(!read("ja/blog/archive/2025/index.html").includes("/ja/blog/sample/"));
    const page = read("ja/blog/post-3/index.html");
    assert.ok(page.includes('href="/ja/blog/post-2/" rel="prev"'));
    assert.ok(page.includes('href="/ja/blog/post-4/" rel="next"'));
    assert.ok(!page.includes('href="/ja/blog/post-6/"'));
    assert.doesNotMatch(page, /関連記事|すべての記事/);
    assert.doesNotMatch(read("en/blog/sample/index.html"), /Related posts|All Posts/);
    assert.match(review, /すべての記事/);

    info.profile.social.youtube = "";
    writeFileSync(profileFile, JSON.stringify(info));
    const publicOnly = astro("build");
    assert.equal(publicOnly.status, 0, publicOnly.stderr);
    assert.doesNotMatch(read("index.html"), /youtube\.com/);
    assert.ok(!existsSync(path.join(dist, "ja/private")));
});
