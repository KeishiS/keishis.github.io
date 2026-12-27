import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

test("生成結果の検査で HTML、SVG、検索データのリンク切れを検出する", (t) => {
    const cwd = mkdtempSync(path.join(tmpdir(), "check-dist-"));
    t.after(() => rmSync(cwd, { recursive: true, force: true }));
    const dist = path.join(cwd, "dist");
    mkdirSync(path.join(dist, "ja/blog"), { recursive: true });
    writeFileSync(path.join(dist, "index.html"), `
        <meta property="og:image" content="/share.png">
        <a href="#section">本文</a>
        <img src="/chart.png">
        <svg><use xlink:href="#icon"/></svg>
        <search data-index="/missing.json"></search>
    `);
    writeFileSync(path.join(dist, "ja/blog/search.json"), JSON.stringify([
        { url: "/article/", title: "記事", description: "概要", keywords: "", text: "" },
    ]));

    const result = spawnSync(process.execPath, [path.resolve("scripts/check-dist.ts")], { cwd, encoding: "utf8" });
    assert.equal(result.status, 1);
    for (const target of ["share.png", "#section", "chart.png", "#icon", "missing.json", "article/"]) {
        assert.ok(result.stderr.includes(target), `${target}\n${result.stderr}`);
    }
});
