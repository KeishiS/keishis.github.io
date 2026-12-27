import { readFile } from "node:fs/promises";
import { posix } from "node:path";
import fg from "fast-glob";
import { parse } from "parse5";
import { siteUrl } from "../src/lib/site.ts";
import { listArticles } from "../src/lib/content/articles.ts";

const files = new Set(await fg("**/*", { cwd: "dist" }));
if (!files.has("index.html")) throw new Error("先にサイトをビルドしてください。");

const errors = new Set();
const expectedArticles = new Set((await listArticles("blog")).map(({ url }) => url.slice(1) + "index.html"));
let pages = 0;

function checkLink(file, value) {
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

function visit(node, file, ids, anchors) {
    const attrs = Object.fromEntries((node.attrs ?? []).map(({ name, value }) => [name, value]));
    if (attrs.id) ids.add(attrs.id);
    if (attrs.href?.startsWith("#") && attrs.href !== "#") {
        anchors.add(decodeURIComponent(attrs.href.slice(1)));
    } else if (attrs.href) checkLink(file, attrs.href);
    if (attrs["data-index"]) checkLink(file, attrs["data-index"]);
    if (attrs.src) checkLink(file, attrs.src);
    if (["og:image", "twitter:image"].includes(attrs.property)) checkLink(file, attrs.content);
    for (const child of node.childNodes ?? []) visit(child, file, ids, anchors);
}

for (const file of files) {
    if (!/\.(html|xml)$/.test(file) && !file.endsWith("/search.json")) continue;
    const text = await readFile("dist/" + file, "utf8");
    if (!file.includes("/private/") && /\/private\/[a-f0-9]{20}/.test(text)) {
        errors.add(`${file} に限定公開 URL が含まれています。`);
    }
    if (file.endsWith(".html")) {
        pages++;
        const ids = new Set();
        const anchors = new Set();
        visit(parse(text), file, ids, anchors);
        if (ids.has("article-body")) expectedArticles.delete(file);
        for (const anchor of anchors) {
            if (!ids.has(anchor)) errors.add(`${file} に #${anchor} がありません。`);
        }
    } else if (file.endsWith("/search.json")) {
        for (const entry of JSON.parse(text)) checkLink(file, entry.url);
    }
}

// リンク先に一覧ページが存在しても、記事本文がなければ URL の競合を検出する。
for (const file of expectedArticles) errors.add(`${file} に公開記事の本文がありません。`);

for (const error of errors) {
    console.error(error.replace(/\/private\/[a-f0-9]{20}/g, "/private/***"));
}
if (errors.size) process.exitCode = 1;
else console.log(`${pages} ページの内部リンク、ページ内リンク、共有画像と検索データを確認しました。`);
