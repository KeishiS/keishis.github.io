import { stat } from "node:fs/promises";
import path from "node:path";
import { analyze } from "@adocweave/wasm/direct";
import type {
    AnalyzeRequest,
    WasmDiagnostic,
    WasmProductSet,
    WasmResolvedResource,
    WasmResourceQuery,
} from "@adocweave/wasm";
import type { Article } from "./content/articles.ts";
import { articleAssets, MEDIA_TYPES } from "./content/assets.ts";

type Logger = {
    warn(message: string): void;
    error(message: string): void;
    debug(message: string): void;
};

const ALLOWED_SCHEMES = ["http", "https", "mailto"];

/** 記事側の `[.role]` のうち、HTMLへ `role-<name>` classとして出力を許可する名前 */
const ALLOWED_BLOCK_ROLES = [
    "definition",
    "theorem",
    "lemma",
    "proposition",
    "corollary",
    "proof",
    "lead",
];

const NO_PRODUCTS: WasmProductSet = {
    syntax: false,
    canonicalAst: false,
    html: false,
    attributeOccurrences: false,
    attributeQueries: false,
    resourceQueries: false,
    diagnostics: false,
    symbols: false,
    projection: false,
};

function guessMediaType(target: string, purpose: WasmResourceQuery["purpose"]): string {
    const ext = path.posix.extname(new URL(target, "file:///").pathname).toLowerCase();
    const known = MEDIA_TYPES[ext];
    if (known) return known;
    if (purpose === "audio") return "audio/mpeg";
    if (purpose === "video") return "video/mp4";
    return "image/png";
}

/** UTF-8 byte offset から 1 始まりの行番号を求める */
function lineOf(sourceBytes: Buffer, offset: number): number {
    let line = 1;
    const end = Math.min(offset, sourceBytes.length);
    for (let i = 0; i < end; i += 1) {
        if (sourceBytes[i] === 0x0a) line += 1;
    }
    return line;
}

/**
 * AdocWeave の HTML をこのサイトの構造へ合わせる。
 * - 文書タイトル（h1.document-title）はページ側で描画するため取り除く。
 * - セクション見出しは `==` が h1 になるため、ページの h1 と衝突しないよう一段下げる。
 * AdocWeave の出力は固定の要素だけで構成され、テキストはエスケープ済みのため、
 * タグ名に対する置換で十分に安全である。
 */
function adaptHtml(html: string): string {
    const withoutTitle = html.replace(/^<h1 class="document-title"[^>]*>.*?<\/h1>\n?/, "");
    return withoutTitle.replace(
        /<(\/?)h([1-5])\b/g,
        (_match, slash: string, level: string) => `<${slash}h${Number(level) + 1}`,
    );
}

type ConvertedArticle = {
    title: string;
    attributes: Map<string, string>;
    html: string;
};

/**
 * AsciiDoc を AdocWeave で解析し、画像などのリソースを解決したうえで HTML へ変換する。
 * 1回目の解析で文書属性とリソース参照を取り出し、2回目で解決結果を渡して HTML を生成する。
 */
export async function convertArticle(
    content: string,
    article: Article,
    logger: Logger,
): Promise<ConvertedArticle> {
    const isJa = article.lang === "ja";
    const analysisOptions: AnalyzeRequest["analysisOptions"] = {
        attributes: {
            "figure-caption": isJa ? "図" : "Figure",
            "table-caption": isJa ? "表" : "Table",
            "example-caption": isJa ? "例" : "Example",
            "listing-caption": isJa ? "コード" : "Code",
        },
        diagnostics: {
            // 本文の折り返し幅は記事の書き方に委ねる
            rules: { "line-too-long": { enabled: false } },
            // 解析時の URL 検査を renderPolicy.activeUrls と揃える
            authoredUrls: { allowedSchemes: ALLOWED_SCHEMES, allowRelative: true },
        },
    };

    const request = { sourceId: article.relativePath, source: content, analysisOptions };
    const first = await analyze({
        ...request,
        products: {
            ...NO_PRODUCTS,
            attributeOccurrences: true,
            resourceQueries: true,
            diagnostics: true,
            projection: true,
        },
    });

    const sourceBytes = Buffer.from(content, "utf-8");
    reportDiagnostics(first.diagnostics, sourceBytes, article, logger);

    const attributes = new Map<string, string>();
    for (const occurrence of first.attributeOccurrences) {
        if (occurrence.operation === "set") {
            attributes.set(occurrence.name, occurrence.value.foldedText);
        } else if (occurrence.operation === "unset") {
            attributes.delete(occurrence.name);
        }
    }

    const title = first.projection?.title?.text;
    if (!title) {
        throw new Error(`Missing document title in ${article.relativePath}`);
    }

    const assets = await articleAssets(article);
    const resources = await Promise.all(
        first.resourceQueries.map((query) => resolveResource(query, article, assets)),
    );

    const second = await analyze({
        ...request,
        products: { ...NO_PRODUCTS, html: true },
        renderInputs: { resources },
        renderPolicy: {
            roles: { allowed: ALLOWED_BLOCK_ROLES },
            activeUrls: {
                allowedSchemes: ALLOWED_SCHEMES,
                // 記事に書かれた相対リンク（同じ記事ディレクトリの PDF など）を許可する
                allowAuthoredRelative: true,
                // 画像などの解決済みリソースはサイトのルート相対 URL で渡す
                allowResolvedRootRelative: true,
            },
        },
    });
    reportDiagnostics(second.renderDiagnostics, sourceBytes, article, logger);

    return { title, attributes, html: adaptHtml(second.html) };
}

async function resolveResource(
    query: WasmResourceQuery,
    article: Article,
    assets: ReadonlyMap<string, string>,
): Promise<WasmResolvedResource> {
    const { target, range, purpose } = query;
    let href = target;
    let byteLength: bigint | null = null;

    // 外部 URL は取得せず、記事内の相対パスだけを配信時と同じ規則で解決する。
    if (!/^[a-z][a-z0-9+.-]*:/i.test(target)) {
        const name = path.posix.normalize(target);
        const filePath = assets.get(name);
        if (!filePath) {
            throw new Error(`${article.relativePath}: resource not found: ${target}`);
        }
        href = article.url + name;
        // Typst から生成する PDF のサイズは、記事を読み込む時点では未確定。
        if (!filePath.endsWith(".typ")) byteLength = BigInt((await stat(filePath)).size);
    }

    return {
        sourceStart: range.start,
        sourceEnd: range.end,
        outcome: {
            status: "resolved",
            href,
            mediaType: guessMediaType(target, purpose),
            byteLength,
        },
    };
}

function reportDiagnostics(
    diagnostics: WasmDiagnostic[],
    sourceBytes: Buffer,
    article: Article,
    logger: Logger,
): void {
    let errors = 0;
    for (const diagnostic of diagnostics) {
        const line = lineOf(sourceBytes, diagnostic.range.start);
        const message = `${article.relativePath}:${line}: [${diagnostic.code}] ${diagnostic.message}`;
        if (diagnostic.severity === "error") {
            errors += 1;
            logger.error(message);
        } else if (diagnostic.severity === "warning") {
            logger.warn(message);
        } else {
            logger.debug(message);
        }
    }
    if (errors > 0) {
        throw new Error(`AdocWeave reported ${errors} error(s) in ${article.relativePath}`);
    }
}
