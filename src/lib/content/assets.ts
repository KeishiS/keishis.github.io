import path from "node:path";
import fg from "fast-glob";
import type { ResolvedResource, ResourceQuery } from "@adocweave/wasm/direct";
import { type Article, sourceRoot } from "./articles.ts";

export const MEDIA_TYPES: Record<string, string> = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif": "image/gif",
    ".webp": "image/webp",
    ".svg": "image/svg+xml",
    ".avif": "image/avif",
    ".bmp": "image/bmp",
    ".ico": "image/x-icon",
    ".mp3": "audio/mpeg",
    ".ogg": "audio/ogg",
    ".wav": "audio/wav",
    ".m4a": "audio/mp4",
    ".mp4": "video/mp4",
    ".webm": "video/webm",
    ".mov": "video/quicktime",
};

// 配信先の相対パスから原稿側のファイルを引く。英語版の同名ファイルを優先する。
export async function articleAssets(article: Article): Promise<Map<string, string>> {
    const directories = [article.articleDir];
    if (article.scope === "blog" && article.lang === "en") {
        directories.unshift(path.join(sourceRoot("blog"), "ja", article.slug));
    }

    const assets = new Map<string, string>();
    for (const cwd of directories) {
        const files = await fg("assets/**/*", { cwd, followSymbolicLinks: false });
        for (const file of files) {
            const ext = path.extname(file);
            if (ext === ".typ") {
                assets.set(file.slice(0, -4) + ".pdf", path.join(cwd, file));
            } else if (MEDIA_TYPES[ext.toLowerCase()]) {
                assets.set(file, path.join(cwd, file));
            }
        }
    }
    return assets;
}

const isExternal = (target: string) => /^[a-z][a-z0-9+.-]*:/i.test(target);

// 開発中は原稿を先に保存できるようにし、本番では実際に配信するファイルと照合する。
export async function resolveResources(
    article: Article,
    queries: ResourceQuery[],
    dev: boolean,
): Promise<ResolvedResource[]> {
    const verify = !dev && queries.some(({ target }) => !isExternal(target));
    const files = verify ? await articleAssets(article) : undefined;

    return queries.map(({ target, range, purpose }) => {
        let href = target;
        if (!isExternal(target)) {
            const name = path.posix.normalize(target);
            if (!name.startsWith("assets/") || (files && !files.has(name))) {
                throw new Error(`${article.relativePath}: resource not found: ${target}`);
            }
            href = article.url + name;
        }
        // 外部のファイルは取得せず、拡張子と原稿での用途から種類を決める。
        const ext = path.posix.extname(new URL(href, "file:///").pathname).toLowerCase();
        const mediaType = MEDIA_TYPES[ext] ??
            (purpose === "audio" ? "audio/mpeg" : purpose === "video" ? "video/mp4" : "image/png");
        return {
            sourceStart: range.start,
            sourceEnd: range.end,
            outcome: { status: "resolved", href, mediaType },
        };
    });
}
