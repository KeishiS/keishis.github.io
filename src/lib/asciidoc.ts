import { readFileSync } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import * as toml from "@iarna/toml";
import * as v from "valibot";
import {
    analyze,
    SourceIndex,
    type Diagnostic,
    type ProductRequest,
    type ResolvedResource,
    type ResourceQuery,
} from "@adocweave/wasm/direct";
import type { Article } from "./content/articles.ts";
import { articleAssets, MEDIA_TYPES } from "./content/assets.ts";
import { renderCodeBlocks } from "./content/codeBlocks.ts";
import { validateData } from "./validateData.ts";

type Logger = Pick<Console, "warn" | "error" | "debug">;

// CLI と記事の変換処理で、検査規則と許可する HTML の表現を共有する。
const configFile = ".adocweave.toml";
const config = validateData(configFile, v.object({
    html: v.object({
        roles: v.array(v.string()),
        "bibliography-labels": v.boolean(),
    }),
    lint: v.object({
        rules: v.record(v.string(), v.object({
            enabled: v.boolean(),
            severity: v.optional(v.picklist(["error", "warning", "information", "hint"])),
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

export async function convertArticle(content: string, article: Article, logger: Logger) {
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
        const files = await articleAssets(article);
        const assets = await Promise.all(resourceQueries.map((q) => resolveResource(q, article, files)));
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
        html: document.sourceBlocks.length ? await renderCodeBlocks(result.html) : result.html,
    };
}

function guessMediaType(target: string, purpose: ResourceQuery["purpose"]): string {
    const ext = path.posix.extname(new URL(target, "file:///").pathname).toLowerCase();
    const known = MEDIA_TYPES[ext];
    if (known) return known;
    if (purpose === "audio") return "audio/mpeg";
    if (purpose === "video") return "video/mp4";
    return "image/png";
}

async function resolveResource(
    query: ResourceQuery,
    article: Article,
    files: ReadonlyMap<string, string>,
): Promise<ResolvedResource> {
    const { target, range, purpose } = query;
    let href = target;
    let byteLength: number | undefined;

    // 外部 URL は取得せず、記事内の相対パスだけを配信時と同じ規則で解決する。
    if (!/^[a-z][a-z0-9+.-]*:/i.test(target)) {
        const name = path.posix.normalize(target);
        const filePath = files.get(name);
        if (!filePath) {
            throw new Error(`${article.relativePath}: resource not found: ${target}`);
        }
        href = article.url + name;
        if (!filePath.endsWith(".typ")) byteLength = (await stat(filePath)).size;
    }
    return {
        sourceStart: range.start,
        sourceEnd: range.end,
        outcome: {
            status: "resolved",
            href,
            mediaType: guessMediaType(target, purpose),
            ...(byteLength === undefined ? {} : { byteLength }),
        },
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
