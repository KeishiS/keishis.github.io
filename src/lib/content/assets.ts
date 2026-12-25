import path from "node:path";
import fg from "fast-glob";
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
