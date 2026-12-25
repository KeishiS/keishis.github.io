import { readFile } from "node:fs/promises";
import { posix } from "node:path";
import fg from "fast-glob";
import { parse } from "parse5";
import { siteUrl } from "../src/lib/site.ts";

const files = new Set(await fg("**/*", { cwd: "dist" }));
if (!files.has("index.html")) throw new Error("先にサイトをビルドしてください。");

const errors = new Set();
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

function visit(node, file) {
    const attrs = Object.fromEntries((node.attrs ?? []).map(({ name, value }) => [name, value]));
    if (attrs.href) checkLink(file, attrs.href);
    if (attrs.src) checkLink(file, attrs.src);
    if (["og:image", "twitter:image"].includes(attrs.property)) checkLink(file, attrs.content);
    for (const child of node.childNodes ?? []) visit(child, file);
}

for (const file of files) {
    if (!/\.(html|xml)$/.test(file)) continue;
    const text = await readFile("dist/" + file, "utf8");
    if (!file.includes("/private/") && /\/private\/[a-f0-9]{20}/.test(text)) {
        errors.add(`${file} に限定公開 URL が含まれています。`);
    }
    if (file.endsWith(".html")) {
        pages++;
        visit(parse(text), file);
    }
}

for (const error of errors) {
    console.error(error.replace(/\/private\/[a-f0-9]{20}/g, "/private/***"));
}
if (errors.size) process.exitCode = 1;
else console.log(`${pages} ページの内部リンクと共有画像を確認しました。`);
