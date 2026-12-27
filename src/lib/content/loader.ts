import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Loader, LoaderContext } from "astro/loaders";
import { articleHeadings, readingMinutes } from "./metadata.ts";
import { convertArticle } from "../asciidoc.ts";
import {
    articleFromFile,
    includePrivate,
    listArticles,
    sourceRoot,
    type Article,
    type Scope,
} from "./articles.ts";

async function loadEntry(article: Article, { logger, parseData, store }: LoaderContext) {
    const filePath = path.join(article.articleDir, "index.adoc");
    const content = await readFile(filePath, "utf8");
    if (content.startsWith("\0GITCRYPT\0")) {
        throw new Error("限定公開の原稿を git-crypt unlock で復号してください。");
    }
    const { title, titleId, attributes, html, document } = await convertArticle(content, article, logger);
    const common = {
        title,
        titleId,
        lang: article.lang,
        description: attributes.get("description"),
        author: attributes.get("author"),
        publishedAt: attributes.get("published_at"),
        bodyHtml: html,
        headings: articleHeadings(document),
    };
    const data = article.scope === "blog"
        ? {
              ...common,
              slug: article.slug,
              category: attributes.get("category"),
              featured: attributes.get("featured"),
              readingMinutes: readingMinutes(document.searchableText.segments),
              searchText: document.searchableText.segments
                  .filter(({ sourceRange }) => sourceRange.start !== document.title?.sourceRange.start)
                  .map(({ text }) => text)
                  .join(" "),
              updatedAt: attributes.get("revdate"),
              tags: (attributes.get("tags") ?? "")
                  .split(",")
                  .map((tag) => tag.trim())
                  .filter(Boolean),
          }
        : { ...common, hash: article.routeSlug };

    const { id } = article;
    const parsed = await parseData({ id, data, filePath });
    store.set({ id, data: parsed });
}

export function asciidocLoader(scope: Scope): Loader {
    return {
        name: `asciidoc-${scope}`,
        async load(context) {
            const { store, watcher, logger } = context;
            store.clear();
            if (scope === "private" && !includePrivate()) return;

            const articles = await listArticles(scope);
            await Promise.all(articles.map((article) => loadEntry(article, context)));

            if (!watcher) return;
            const root = sourceRoot(scope) + path.sep;
            watcher.on("all", async (event, filePath) => {
                if (!filePath.startsWith(root) || path.basename(filePath) !== "index.adoc") return;
                if (event !== "add" && event !== "change" && event !== "unlink") return;

                try {
                    const article = articleFromFile(scope, filePath);
                    if (event === "unlink") store.delete(article.id);
                    else await loadEntry(article, context);
                } catch (error) {
                    logger.error(error instanceof Error ? error.message : String(error));
                }
            });
        },
    };
}
