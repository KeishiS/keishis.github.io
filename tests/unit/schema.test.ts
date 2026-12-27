import assert from "node:assert/strict";
import test from "node:test";
import type { z } from "astro/zod";
import { blogSchema, privateSchema } from "../../src/lib/content/schema.ts";

const article = {
    lang: "ja" as const,
    title: "記事",
    titleId: "_記事",
    description: "説明",
    bodyHtml: "<p>本文</p>",
    headings: [],
};
const post = {
    ...article,
    slug: "sample",
    author: "Example",
    publishedAt: "2024-02-29",
    updatedAt: "2024-03-01",
    searchText: "本文",
    tags: [],
} satisfies z.input<typeof blogSchema>;

for (const [scenario, key, value] of [
    ["実在しない公開日", "publishedAt", "2025-02-29"],
    ["時刻を含む公開日", "publishedAt", "2025-01-01T00:30:00"],
    ["時刻と時差を含む更新日", "updatedAt", "2025-01-01T00:30:00+09:00"],
    ["未知のカテゴリ", "category", "typo"],
    ["ピックアップ記事の指定に使えない値", "featured", "yes"],
] satisfies [string, keyof z.input<typeof blogSchema>, string][]) {
    test(`${scenario}を該当する項目のエラーとして報告する`, () => {
        const result = blogSchema.safeParse({ ...post, [key]: value });
        assert.equal(result.success, false);
        assert.deepEqual(result.error.issues.map((issue) => issue.path), [[key]]);
    });
}

test("公開日は UTC の午前 0 時とし、指定がなければ技術カテゴリでピックアップ対象外とする", () => {
    const parsed = blogSchema.parse(post);
    assert.equal(parsed.publishedAt.toISOString(), "2024-02-29T00:00:00.000Z");
    assert.equal(parsed.updatedAt.toISOString(), "2024-03-01T00:00:00.000Z");
    assert.equal(parsed.category, "technical");
    assert.equal(parsed.featured, false);
    assert.equal(blogSchema.parse({ ...post, featured: "false" }).featured, false);
    assert.equal(blogSchema.parse({ ...post, featured: "true" }).featured, true);
});

test("限定公開記事では著者と公開日を省略でき、指定した日付は検証する", () => {
    const page = { ...article, hash: "sample" } satisfies z.input<typeof privateSchema>;
    assert.deepEqual(privateSchema.parse(page), page);
    assert.equal(privateSchema.safeParse({ ...page, publishedAt: "2025-02-29" }).success, false);
});
