import assert from "node:assert/strict";
import test from "node:test";
import type { Element } from "hast";
import { fromHtml } from "hast-util-from-html";
import { convertArticle } from "../../src/lib/asciidoc.ts";
import { articleFromFile } from "../../src/lib/content/articles.ts";
import { children, elements, hasClass, text } from "../../src/lib/html.ts";

const article = articleFromFile("blog", "src/data/blog/ja/example/index.adoc");

async function render(body: string) {
    const { bodyHtml } = await convertArticle(`= サンプル\n:stem: latexmath\n\n${body}\n`, article, {
        ...console,
        warn: (message: string) => assert.match(message, /missing-source-language/),
    });
    return fromHtml(bodyHtml, { fragment: true });
}

function sourceCode(figure: Element) {
    assert.ok(hasClass(figure, "source-block"));
    const [pre] = children(figure, "pre");
    return children(pre, "code")[0];
}

function block(language: string, source: string) {
    return `[source${language ? "," + language : ""}]\n----\n${source}\n----`;
}

test("コードの本文と構文色を保ち、空行と桁上がりを含めて行番号と表示幅を決める", async () => {
    const source = "/* first\n   second */\n\nlet m = a < b && b > c;";
    const root = await render(`[#sample]\n.main.rs\n${block("rust,linenums,start=998", source)}`);
    const [figure] = children(root, "figure");
    assert.equal(figure.properties.id, "sample");
    const code = sourceCode(figure);
    assert.equal(text(code), source + "\n");
    const lines = children(code, "span").filter((span) => hasClass(span, "line"));
    assert.deepEqual(lines.map((line) => line.properties.dataLine), ["998", "999", "1000", "1001"]);
    assert.ok(typeof code.properties.style === "string");
    assert.match(code.properties.style, /--line-number-width:\s*4ch/);
    assert.ok(elements(code, "span").some(({ properties: { style } }) =>
        typeof style === "string" && style.includes("--shiki-token-")));
});

test("標準では行番号を付けず、無題の 1 行にはヘッダーを付けない", async () => {
    const root = await render([
        block("python", 'if True:\n    print("ok")'),
        block("bash", "pnpm install"),
    ].join("\n\n"));
    const [python, bash] = children(root, "figure");
    assert.deepEqual(children(python, "figcaption").map(text), ["Python"]);
    assert.ok(children(sourceCode(python), "span").every((line) => line.properties.dataLine === undefined));
    assert.equal(children(bash, "figcaption").length, 0);
    assert.equal(text(sourceCode(bash)), "pnpm install\n");
});

test("パスの文字を保ち、ディレクトリ名や拡張子が言語名と同じでも言語を表示する", async () => {
    const root = await render([
        ".+python/pkg/_example.pyi+\n" + block("python", "def f(): ..."),
        ".Cargo.toml\n" + block("toml", "[package]"),
        ".`Cargo.toml` の設定例\n" + block("toml", "[package]"),
    ].join("\n\n"));
    const captions = elements(root, "figcaption");
    assert.deepEqual(captions.map((caption) => children(caption, "span").map(text)), [
        ["コード 1. python/pkg/_example.pyi", "Python"],
        ["コード 2. Cargo.toml", "TOML"],
        ["コード 3. Cargo.toml の設定例", "TOML"],
    ]);
    assert.equal(elements(captions[0], "code").length, 0);
    assert.equal(elements(captions[0], "wbr").length, 2);
    assert.deepEqual(elements(captions[2], "code").map(text), ["Cargo.toml"]);
});

test("未指定・未知の言語を安全に表示し、数式と詩はコードに変換しない", async () => {
    const source = "<script>1 + 2</script>";
    const root = await render([
        block("", source),
        block("unknown-code", source),
        "[verse]\n____\none\ntwo\n____",
        "[stem]\n++++\nx^2\n++++",
    ].join("\n\n"));
    const figures = children(root, "figure");
    assert.equal(figures.length, 2);
    assert.equal(elements(root, "script").length, 0);
    for (const figure of figures) assert.equal(text(sourceCode(figure)), source + "\n");
    const verse = elements(root).find((node) => hasClass(node, "verse"));
    assert.ok(verse);
    assert.equal(text(verse).trim(), "one\ntwo");
    assert.equal(elements(root, "math").length, 1);
});
