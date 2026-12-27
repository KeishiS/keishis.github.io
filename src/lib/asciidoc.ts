import { readFileSync } from "node:fs";
import * as toml from "@iarna/toml";
import { z } from "astro/zod";
import {
    analyze,
    SourceIndex,
    type Diagnostic,
    type ProductRequest,
} from "@adocweave/wasm/direct";
import type { Article } from "./content/articles.ts";
import { resolveResources } from "./content/assets.ts";
import { renderArticleHtml } from "./content/articleHtml.ts";
import { validateData } from "./validateData.ts";

type Logger = Pick<Console, "warn" | "error" | "debug">;

// CLI と記事の変換処理で、検査規則と許可する HTML の表現を共有する。
const configFile = ".adocweave.toml";
const config = validateData(configFile, z.object({
    html: z.object({
        roles: z.array(z.string()),
        "bibliography-labels": z.boolean(),
    }),
    lint: z.object({
        rules: z.record(z.object({
            enabled: z.boolean(),
            severity: z.enum(["error", "warning", "information", "hint"]).optional(),
        })),
    }),
}), toml.parse(readFileSync(configFile, "utf8")));

const allowedSchemes = ["http", "https", "mailto"];
const render = {
    html: {
        // 記事の h1 は ArticleLayout が描画する。
        renderDocumentTitle: false,
        sectionHeadingLevel: "h2",
        bibliographyLabels: config.html["bibliography-labels"],
        roles: { allowed: config.html.roles },
        activeUrls: {
            allowedSchemes,
            allowAuthoredRelative: true,
            allowResolvedRootRelative: true,
        },
    },
    diagnostics: {
        rules: config.lint.rules,
        authoredUrls: { allowedSchemes, allowRelative: true },
    },
} satisfies ProductRequest;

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

    const first = await analyze({
        source,
        products: { ...render, document: true, headerAttributes: true, resourceQueries: true },
    });
    const { document, headerAttributes, resourceQueries } = first;
    if (!document || !headerAttributes || !resourceQueries) {
        throw new Error(`AdocWeave returned incomplete metadata for ${source.id}`);
    }

    // 画像などの参照がある記事だけ、解決した URL を渡して再描画する。
    let result = first;
    if (resourceQueries.length) {
        const assets = await resolveResources(article, resourceQueries, dev);
        result = await analyze({ source, products: render, resources: { assets } });
    }

    reportDiagnostics(result.diagnostics ?? [], content, source.id, logger);
    if (result.html === undefined) throw new Error(`Missing HTML for ${source.id}`);
    const title = document.structure.headings.find((heading) => heading.kind === "document-title");
    if (!title?.displayTitle) throw new Error(`Missing document title in ${source.id}`);

    return {
        title: title.displayTitle,
        titleId: title.id,
        attributes: new Map(headerAttributes),
        document,
        html: await renderArticleHtml(result.html, article.lang),
    };
}

function reportDiagnostics(diagnostics: Diagnostic[], text: string, file: string, logger: Logger) {
    if (!diagnostics.length) return;
    const index = new SourceIndex(text);
    // 解析時と描画時に同じ箇所の問題が報告されることがある。
    const reported = new Set<string>();
    let errors = 0;
    for (const { id, range, severity, code, message } of diagnostics) {
        const key = `${severity}:${id}`;
        if (reported.has(key)) continue;
        reported.add(key);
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
