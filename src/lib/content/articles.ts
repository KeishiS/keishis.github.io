import path from "node:path";
import fg from "fast-glob";
import { postPath } from "../site.ts";
import { locales } from "../../i18n/utils.ts";
import { privatePageHash, privatePageSalt } from "./private.ts";

export type Scope = "blog" | "private";

// 一覧の URL と、各記事の配下に生成するファイル・ディレクトリ。
const blogRoutes = new Set(["category", "tag", "search.json"]);
const articleEntries = new Set(["assets", "og.png", "index.html"]);

export function includePrivate(): boolean {
    return process.env.INCLUDE_PRIVATE === "true";
}

export function sourceRoot(scope: Scope): string {
    return path.resolve("src/data", scope);
}

export function articleFromFile(scope: Scope, filePath: string) {
    const relativePath = path.relative(sourceRoot(scope), filePath);
    const [language, ...parts] = relativePath.split(path.sep);
    const lang = locales.find((locale) => locale === language);
    const filename = parts.pop();
    const validDepth = scope === "private" ? parts.length === 1 : parts.length > 0;
    if (!lang || filename !== "index.adoc" || !validDepth) {
        throw new Error(`記事の言語または配置が不正です。 ${relativePath}`);
    }

    const slug = parts.join("/");
    if (scope === "blog" && (
        blogRoutes.has(parts[0]) ||
        parts.some((part) => articleEntries.has(part)) || /[%?#\\]/.test(slug)
    )) {
        throw new Error(`記事の URL に予約済みの名前または使用できない文字が含まれています。 ${relativePath}`);
    }
    const routeSlug = scope === "private" ? privatePageHash(slug, privatePageSalt()) : slug;
    return {
        scope,
        lang,
        slug,
        routeSlug,
        relativePath,
        id: `${lang}/${slug}`,
        articleDir: path.dirname(filePath),
        url: scope === "blog" ? postPath(lang, slug) : `/${lang}/private/${routeSlug}/`,
    };
}

export type Article = ReturnType<typeof articleFromFile>;

export async function listArticles(scope: Scope): Promise<Article[]> {
    if (scope === "private" && !includePrivate()) return [];
    const files = await fg("**/index.adoc", {
        cwd: sourceRoot(scope),
        absolute: true,
        followSymbolicLinks: false,
    });
    return files.sort().map((file) => articleFromFile(scope, file));
}
