import { readFile } from "node:fs/promises";
import { posix } from "node:path";
import fg from "fast-glob";
import { fromHtml } from "hast-util-from-html";
import { elements } from "../src/lib/html.ts";
import { siteUrl } from "../src/lib/site.ts";
import { listArticles } from "../src/lib/content/articles.ts";
import { searchIndexSchema } from "../src/lib/content/schema.ts";
import { validateData } from "../src/lib/validateData.ts";

const files = new Set(await fg("**/*", { cwd: "dist" }));
if (!files.has("index.html")) throw new Error("先にサイトをビルドしてください。");

const errors = new Set<string>();
const expectedArticles = new Set((await listArticles("blog")).map(({ url }) => url.slice(1) + "index.html"));
let pages = 0;

function checkLink(file: string, value: string) {
    const url = new URL(value, new URL("/" + file, siteUrl));
    if (["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
        errors.add(`${file} に開発環境へのリンクがあります。`);
    }
    if (url.origin !== siteUrl) return;

    const target = decodeURIComponent(url.pathname.slice(1));
    const index = posix.join(target, "index.html");
    if (!files.has(target) && !files.has(index)) {
        errors.add(`${file} のリンク先がありません。 ${target}`);
    }
}

function checkHtml(file: string, html: string) {
    const ids = new Set<string>();
    const anchors = new Set<string>();
    for (const { properties } of elements(fromHtml(html))) {
        const { id, dataIndex, src, property, content } = properties;
        if (typeof id === "string") ids.add(id);
        for (const href of [properties.href, properties.xLinkHref]) {
            if (typeof href !== "string" || href === "#") continue;
            if (href.startsWith("#")) anchors.add(decodeURIComponent(href.slice(1)));
            else checkLink(file, href);
        }
        if (typeof dataIndex === "string") checkLink(file, dataIndex);
        if (typeof src === "string") checkLink(file, src);
        if (property === "og:image" || property === "twitter:image") {
            if (typeof content === "string" && content) checkLink(file, content);
            else errors.add(`${file} に ${property} の URL がありません。`);
        }
    }
    if (ids.has("article-body")) expectedArticles.delete(file);
    for (const anchor of anchors) {
        if (!ids.has(anchor)) errors.add(`${file} に #${anchor} がありません。`);
    }
}

for (const file of files) {
    const searchIndex = posix.basename(file) === "search.json";
    if (!/\.(html|xml)$/.test(file) && !searchIndex) continue;
    const text = await readFile("dist/" + file, "utf8");
    if (!file.includes("/private/") && /\/private\/[a-f0-9]{20}/.test(text)) {
        errors.add(`${file} に限定公開 URL が含まれています。`);
    }
    if (file.endsWith(".html")) {
        pages++;
        checkHtml(file, text);
    } else if (searchIndex) {
        const entries = validateData(file, searchIndexSchema, JSON.parse(text));
        for (const entry of entries) checkLink(file, entry.url);
    }
}

// リンク先に一覧ページが存在しても、記事本文がなければ URL の競合を検出する。
for (const file of expectedArticles) errors.add(`${file} に公開記事の本文がありません。`);

for (const error of errors) {
    console.error(error.replace(/\/private\/[a-f0-9]{20}/g, "/private/***"));
}
if (errors.size) process.exitCode = 1;
else console.log(`${pages} ページの内部リンク、ページ内リンク、共有画像と検索データを確認しました。`);
