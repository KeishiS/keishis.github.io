import { copyFile, mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";
import { listArticles, sourceRoot, type Article } from "../lib/content/articles.ts";
import { articleAssets, MEDIA_TYPES } from "../lib/content/assets.ts";
import { compileTypst } from "./typst.ts";

async function allArticles() {
    const [posts, pages] = await Promise.all([listArticles("blog"), listArticles("private")]);
    return [...posts, ...pages];
}

async function publishAssets(outDir: string) {
    for (const article of await allArticles()) {
        for (const [name, source] of await articleAssets(article)) {
            const output = path.join(outDir, article.url, name);
            await mkdir(path.dirname(output), { recursive: true });
            if (source.endsWith(".typ")) await compileTypst(source, output);
            else await copyFile(source, output);
        }
    }
}

async function readAsset(article: Article, name: string) {
    const source = (await articleAssets(article)).get(name);
    if (!source) return;
    if (source.endsWith(".typ")) {
        return { type: "application/pdf", bytes: await compileTypst(source) };
    }
    const type = MEDIA_TYPES[path.extname(name).toLowerCase()];
    return { type, bytes: await readFile(source) };
}

export function articleFiles(): AstroIntegration {
    return {
        name: "article-files",
        hooks: {
            "astro:build:done": ({ dir }) => publishAssets(fileURLToPath(dir)),
            "astro:server:setup": ({ server }) => {
                // 記事の URL だけを索引にする。添付ファイルは対象記事の最新の一覧から選ぶ。
                let index: Promise<Map<string, Article>> | undefined;
                const roots = [sourceRoot("blog"), sourceRoot("private")].map((dir) => dir + path.sep);
                server.watcher.on("all", (event, file) => {
                    if (!roots.some((root) => file.startsWith(root))) return;
                    if (path.basename(file) === "index.adoc" && (event === "add" || event === "unlink")) {
                        index = undefined;
                    } else if (file.includes(`${path.sep}assets${path.sep}`)) {
                        server.ws.send({ type: "full-reload" });
                    }
                });

                server.middlewares.use(async (req, res, next) => {
                    if (!req.url?.includes("/assets/")) return next();
                    try {
                        const url = new URL(req.url, "http://localhost");
                        const pathname = decodeURIComponent(url.pathname);
                        const start = pathname.indexOf("/assets/") + 1;
                        index ??= allArticles().then((articles) => new Map(articles.map((a) => [a.url, a])));
                        const article = (await index).get(pathname.slice(0, start));
                        if (!article) return next();
                        const asset = await readAsset(article, pathname.slice(start));
                        if (!asset) return next();

                        res.setHeader("Content-Type", asset.type);
                        res.setHeader("Content-Length", asset.bytes.length);
                        res.end(asset.bytes);
                    } catch (error) {
                        next(error);
                    }
                });
            },
        },
    };
}
