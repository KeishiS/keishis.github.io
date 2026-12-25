import { copyFile, mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";
import { listArticles } from "../lib/content/articles.ts";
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

// 開発中に追加・削除したファイルを、サーバーを再起動せずに反映する。
async function readAsset(pathname: string) {
    const articles = await allArticles();
    const article = articles.find((item) => pathname.startsWith(item.url + "assets/"));
    if (!article) return;

    const name = pathname.slice(article.url.length);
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
                server.middlewares.use(async (req, res, next) => {
                    if (!req.url?.includes("/assets/")) return next();
                    try {
                        const url = new URL(req.url, "http://localhost");
                        const asset = await readAsset(decodeURIComponent(url.pathname));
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
