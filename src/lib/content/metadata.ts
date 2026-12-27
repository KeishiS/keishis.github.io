import type { DocumentView } from "@adocweave/wasm/direct";
import type { Article } from "./articles.ts";

// AdocWeave の解析結果から、記事のコレクションに登録する項目だけを取り出す。
export function articleMetadata(article: Article, document: DocumentView, headerAttributes: [string, string][]) {
    const attributes = new Map(headerAttributes);
    const title = document.structure.headings.find((heading) => heading.kind === "document-title");
    if (!title?.displayTitle) throw new Error(`Missing document title in ${article.relativePath}`);

    const headings = document.structure.headings
        .filter(({ tocIncluded, level }) => tocIncluded && (level === 1 || level === 2))
        .map(({ id, level, displayTitle }) => ({
            id,
            level: level + 1,
            text: displayTitle,
        }));
    const common = {
        title: title.displayTitle,
        titleId: title.id,
        headings,
        lang: article.lang,
        description: attributes.get("description"),
        author: attributes.get("author"),
        publishedAt: attributes.get("published_at"),
    };
    if (article.scope === "private") return { ...common, hash: article.routeSlug };

    return {
        ...common,
        slug: article.slug,
        category: attributes.get("category"),
        featured: attributes.get("featured"),
        updatedAt: attributes.get("revdate"),
        tags: (attributes.get("tags") ?? "").split(",").map((tag) => tag.trim()).filter(Boolean),
        // タイトルは独立した検索項目。本文中の同じ語句は残す。
        searchText: document.searchableText.segments
            .filter(({ sourceRange }) => sourceRange.start !== title.titleRange.start)
            .map(({ text }) => text)
            .join(" "),
    };
}
