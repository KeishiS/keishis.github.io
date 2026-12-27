import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
    cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync,
} from "node:fs";
import path from "node:path";
import test, { type TestContext } from "node:test";
import type { Element, Parents, Root } from "hast";
import { fromHtml } from "hast-util-from-html";
import { ui } from "../../src/i18n/ui.ts";
import { privatePageHash } from "../../src/lib/content/private.ts";
import { searchIndexSchema } from "../../src/lib/content/schema.ts";
import { elements, text } from "../../src/lib/html.ts";
import { info } from "../fixtures/info.ts";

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
        const data = structuredClone(info);
        data.profile.social.youtube = youtube;
        writeFileSync(path.join(cwd, "info.json"), JSON.stringify(data));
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

function post(title: string, date: string, attributes: string, body = "検索用の本文。") {
    return `= ${title}
:description: Test page
:published_at: ${date}
:revdate: ${date}
:author: Example
${attributes}

${body}
`;
}

function writeArticles(cwd: string) {
    function write(name: string, content: string) {
        const file = path.join(cwd, "src/data", name);
        mkdirSync(path.dirname(file), { recursive: true });
        writeFileSync(file, content);
    }

    const image = "image::assets/example.png[Example]";
    const intro = `== Intro

[#details]
=== Details
`;
    const sections = `${intro}

[source,python,linenums]
----
print(42)
----

== Summary

式 latexmath:[x^2] の例です。
`;
    const body = `${image}\n\n<<_test,記事の先頭>>\n\n${sections}`;
    write("blog/ja/sample/index.adoc", post("Test", "2024-02-29", ":tags: Test", body));
    write("blog/en/sample/index.adoc", post("Example", "2025-01-02", ":tags: Test", `${image}\n\n${intro}`));

    // 書評と「読書」タグの対象を意図的にずらす。同日の記事は ID 順になる。
    write("blog/ja/book/index.adoc", post("本", "2025-01-02", ":category: review\n:tags: Local, 読書\n:featured: true"));
    write("blog/ja/diary/index.adoc", post("日記", "2025-01-02", ":category: diary\n:tags: 読書"));
    write("blog/ja/review/index.adoc", post("論評", "2025-01-03", ":category: review\n:tags: Local"));
    write("blog/ja/sample/assets/example.png", "fallback");
    write("blog/ja/sample/assets/other.png", "ja");
    write("blog/en/sample/assets/other.png", "en");
    write("private/ja/sample/index.adoc", "= Unlisted\n:description: Sample\n\nExample.\n\n" + sections);
    write("private/ja/sample/notes.txt", "unpublished");
    write("private/ja/sample/assets/notes.txt", "unpublished");
    write("private/ja/sample/assets/stale.pdf", "old");
    write("private/ja/sample/assets/image.png", "private");
    if (typst) write("private/ja/sample/assets/index.typ", '#set text(font: "Noto Sans JP")\n日本語の資料');
}

function section(root: Root, id: string) {
    const found = elements(root, "section").find((node) => node.properties.id === id);
    assert.ok(found, id);
    return found;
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

function titles(root: Parents) {
    return elements(root, "h3").map((heading) => text(heading).trim());
}

test("公開記事と限定公開記事を含むサイトの生成", async (t) => {
    const { cwd, dist, build, read, page } = fixture(t);
    const youtube = "https://www.youtube.com/@example";
    const buildLog = build({ includePrivate: true, youtube });
    const home = page();
    const englishHome = page("en");
    const sample = page("ja/blog/sample");
    const english = page("en/blog/sample");
    const privatePage = page(unlisted);

    await t.test("ホームでは経歴の後にピックアップ記事を置き、指定のない言語では省く", () => {
        const headings = (doc: Root) => elements(doc, "h2").map(text);
        assert.deepEqual(headings(home), [
            ui.ja["publications.selected_title"], ui.ja["career.title"], ui.ja["writing.title"], ui.ja["nav.portfolio"],
        ]);
        assert.deepEqual(headings(englishHome), [
            ui.en["publications.selected_title"], ui.en["career.title"], ui.en["nav.portfolio"],
        ]);
        const writing = section(home, "writing");
        assert.deepEqual(titles(writing), ["本"]);
        assert.ok(hasLink(writing, "/ja/blog/book/"));
    });

    await t.test("日英のホームで職歴を学歴の前に表示する", () => {
        for (const [doc, lang] of [[home, "ja"], [englishHome, "en"]] as const) {
            const career = section(doc, "career");
            assert.deepEqual(titles(career), [ui[lang]["career.experience"], ui[lang]["career.education"]]);
            assert.deepEqual(elements(career, "h4").map((el) => text(el).trim()), ["Engineer", "Student"]);
            assert.match(text(career), lang === "ja" ? /開発[\s\S]*統計学/ : /Development[\s\S]*Statistics/);
        }
    });

    await t.test("ホームの言語に合わせてサイト名、氏名、制作物の説明を切り替える", () => {
        for (const [doc, lang] of [[home, "ja"], [englishHome, "en"]] as const) {
            assert.equal(text(elements(doc, "title")[0]), info.site[`title_${lang}`]);
            assert.equal(text(elements(doc, "h1")[0]).trim(), info.profile[`name_${lang}`]);
            assert.ok(text(section(doc, "portfolio")).includes(info.profile.portfolio[0][`description_${lang}`]));
        }
    });

    await t.test("ホームの主要業績は分類をまたいで新しい順、業績一覧は分類ごとの掲載順になる", () => {
        assert.deepEqual(titles(section(home, "publications")), ["April", "January", "December"]);
        const all = section(page("publications"), "publications");
        assert.deepEqual(titles(all), ["December", "April", "Other", "January"]);
        assert.match(text(all), /Example Conference/);
    });

    await t.test("限定公開の URL 一覧と CI のマスク登録を切り替える", () => {
        const script = path.resolve("scripts/print-private-urls.ts");
        const site = "https://example.org";
        function output(...args: string[]) {
            const result = spawnSync(process.execPath, [script, ...args], {
                cwd, env: { ...process.env, PRIVATE_PAGE_SALT: salt, SITE_URL: site }, encoding: "utf8",
            });
            assert.equal(result.status, 0, result.stderr);
            assert.ok(!result.stderr.includes(hash));
            assert.doesNotMatch(result.stderr, /ja\/sample/);
            return result.stdout.trim();
        }
        assert.deepEqual(output().split(/\s+/), ["ja/sample", `${site}/${unlisted}/`]);
        assert.equal(output("--mask"), "::add-mask::" + hash);
    });

    await t.test("限定公開記事を検索対象から外し、公開用ファイルとログに URL を残さない", () => {
        const robots = elements(privatePage, "meta").find((el) => el.properties.name === "robots");
        assert.equal(robots?.properties.content, "noindex, nofollow");
        assert.ok(!buildLog.includes(hash));
        for (const file of [
            "index.html", "en/index.html", "sitemap-0.xml", "ja/rss.xml", "en/rss.xml",
            "ja/blog/index.html", "en/blog/index.html", "ja/blog/search.json", "en/blog/search.json",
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
        for (const dir of ["ja/blog/book", "ja/blog/tag/Local", "ja/blog/category/review"]) {
            const japaneseOnly = page(dir);
            assert.deepEqual(languageLinks(japaneseOnly), [], dir);
            assert.equal(englishVersion(japaneseOnly), undefined, dir);
        }
    });

    await t.test("記事タイトルの参照先を一意に保ち、目次を見出し数で出し分ける", () => {
        const headings = elements(sample, "h1");
        assert.equal(headings.length, 1);
        assert.ok(headings[0].properties.id);
        assert.ok(hasLink(sample, `#${headings[0].properties.id}`));
        const toc = (doc: Root, name: string) =>
            elements(doc, "nav").find((nav) => nav.properties.ariaLabel === name);
        for (const doc of [sample, privatePage]) {
            const contents = toc(doc, ui.ja["post.contents"]);
            assert.ok(contents && hasLink(contents, "#details"));
        }
        assert.equal(toc(english, ui.en["post.contents"]), undefined);
    });

    await t.test("公開記事と限定公開ページのどちらもビルド時に数式とコードの行番号を生成する", () => {
        for (const doc of [sample, privatePage]) {
            assert.ok(elements(doc, "math").length > 0);
            assert.ok(elements(doc, "span").some((el) => el.properties.dataLine === "1"));
        }
    });

    await t.test("業績と制作物は英語のまま往復でき、対応する日本語版にも移動できる", () => {
        for (const dir of ["publications", "portfolio"]) {
            const en = page(`en/${dir}`);
            assert.ok(hasLink(englishHome, `/en/${dir}/`));
            assert.equal(elements(en, "html")[0].properties.lang, "en");
            assert.ok(hasLink(en, "/en/"));
            assert.ok(hasLink(en, `/${dir}/`));
            assert.equal(englishVersion(page(dir)), `/en/${dir}`);
        }
    });

    await t.test("全文検索には同じ言語の公開記事の本文とコードを収録する", () => {
        const ja = searchIndexSchema.parse(JSON.parse(read("ja/blog/search.json")));
        const en = searchIndexSchema.parse(JSON.parse(read("en/blog/search.json")));
        assert.deepEqual(ja.map((entry) => entry.title).sort(), ["Test", "日記", "本", "論評"]);
        assert.deepEqual(en.map((entry) => entry.title), ["Example"]);
        assert.ok(ja.find((entry) => entry.title === "本")?.text.includes("検索用の本文"));
        assert.ok(ja.find((entry) => entry.title === "Test")?.text.includes("print(42)"));
    });

    await t.test("年別一覧は新しい順に並べ、同じ公開日なら記事 ID 順にする", () => {
        const blog = page("ja/blog");
        assert.deepEqual(elements(blog, "h2").map((el) => el.properties.id), ["year-2025", "year-2024"]);
        assert.deepEqual(titles(blog), ["論評", "本", "日記", "Test"]);
        assert.ok(hasLink(blog, "/ja/blog/sample/"));
    });

    await t.test("カテゴリとタグの一覧には該当する記事だけを掲載する", () => {
        assert.deepEqual(titles(page("ja/blog/category/review")), ["論評", "本"]);
        assert.deepEqual(titles(page("ja/blog/tag/読書")), ["本", "日記"]);
    });

    await t.test("記事末尾には同じ言語の前後の記事だけを案内する", () => {
        const doc = page("ja/blog/book");
        assert.ok(hasLink(doc, "/ja/blog/diary/", "prev"));
        assert.ok(hasLink(doc, "/ja/blog/review/", "next"));
        assert.ok(!elements(english, "a").some((el) => hasRel(el, "prev") || hasRel(el, "next")));
    });

    await t.test("公開分だけを再生成すると限定公開記事と未設定の YouTube が残らない", () => {
        assert.ok(hasLink(home, youtube));
        build();
        assert.doesNotMatch(read("index.html"), /youtube\.com/);
        assert.ok(!existsSync(path.join(dist, "ja/private")));
    });
});
