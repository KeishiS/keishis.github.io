import { readFileSync } from "node:fs";
import {
    analyze,
    parseConfig,
    SourceIndex,
    type Diagnostic,
    type Policy,
} from "@adocweave/wasm/direct";
import { renderArticleHtml } from "./content/articleHtml.ts";
import type { Article } from "./content/articles.ts";
import { resolveResources } from "./content/assets.ts";
import { articleMetadata } from "./content/metadata.ts";

type Logger = Pick<Console, "warn" | "error" | "debug">;

// 原稿の設定は CLI と共有し、サイトへの埋め込み条件だけをここで指定する。
const { settings } = await parseConfig(readFileSync(".adocweave.json", "utf8"));
const allowedSchemes = ["http", "https", "mailto"];
const policy = {
    renderDocumentTitle: false,
    sectionHeadingLevel: "h2",
    authoredUrls: { allowedSchemes, allowRelative: true },
    activeUrls: {
        allowedSchemes,
        allowAuthoredRelative: true,
        allowResolvedRootRelative: true,
    },
} satisfies Policy;

export async function convertArticle(content: string, article: Article, logger: Logger, { dev = false } = {}) {
    const isJa = article.lang === "ja";
    const source = {
        id: article.relativePath,
        text: content,
        attributes: {
            "figure-caption": isJa ? "図" : "Figure",
            "table-caption": isJa ? "表" : "Table",
            "example-caption": isJa ? "例" : "Example",
            "listing-caption": isJa ? "コード" : "Code",
        },
    };

    const request = { source, settings, policy };
    let result = await analyze({
        ...request,
        products: ["document", "headerAttributes", "resourceQueries", "html", "diagnostics"],
    });
    const { document, headerAttributes, resourceQueries } = result;
    if (!document || !headerAttributes || !resourceQueries) {
        throw new Error(`AdocWeave returned incomplete metadata for ${source.id}`);
    }

    // 画像などの参照がある記事だけ、解決した URL を渡して再描画する。
    if (resourceQueries.length) {
        const assets = await resolveResources(article, resourceQueries, dev);
        result = await analyze({ ...request, products: ["html", "diagnostics"], resources: { assets } });
    }

    reportDiagnostics(result.diagnostics ?? [], content, source.id, logger);
    if (result.html === undefined) throw new Error(`Missing HTML for ${source.id}`);
    return {
        ...articleMetadata(article, document, headerAttributes),
        bodyHtml: await renderArticleHtml(result.html, article.lang),
    };
}

function reportDiagnostics(diagnostics: Diagnostic[], text: string, file: string, logger: Logger) {
    if (!diagnostics.length) return;
    const index = new SourceIndex(text);
    let errors = 0;
    for (const { range, severity, code, message } of diagnostics) {
        const { line, character } = index.positionAt(range.start);
        const detail = `${file}:${line + 1}:${character + 1}: [${code}] ${message}`;
        if (severity === "error") {
            errors++;
            logger.error(detail);
        } else if (severity === "warning") {
            logger.warn(detail);
        } else {
            logger.debug(detail);
        }
    }
    if (errors) throw new Error(`AdocWeave reported ${errors} error(s) in ${file}`);
}
