import assert from "node:assert/strict";
import test from "node:test";
import { articleFromFile } from "../../src/lib/content/articles.ts";
import { privatePageHash } from "../../src/lib/content/private.ts";

test("発行済みの限定公開 URL と同じ規則でハッシュを生成する", () => {
    assert.equal(privatePageHash("sample", "-test-salt"), "5f1ad945afbfa6e0af3c");
});

test("未対応の言語と限定公開記事の階層の誤りを拒否する", () => {
    assert.throws(() => articleFromFile("blog", "src/data/blog/fr/sample/index.adoc"));
    assert.throws(() => articleFromFile("private", "src/data/private/ja/a/b/index.adoc"));
});

test("一覧、検索データ、添付ファイルと URL が競合する公開記事を拒否する", () => {
    const post = (slug: string) => articleFromFile("blog", `src/data/blog/ja/${slug}/index.adoc`);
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
