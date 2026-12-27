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

test("コードの ID、タイトル、本文を保ち、指定した番号から空行も含めて数える", async () => {
    const source = "/* first\n   second */\n\nlet m = a < b && b > c;";
    const root = await render(`[#sample]\n.main.rs\n${block("rust,linenums,start=8", source)}`);
    const [figure] = children(root, "figure");
    assert.equal(figure.properties.id, "sample");
    const captions = children(figure, "figcaption");
    assert.equal(captions.length, 1);
    assert.deepEqual(children(captions[0], "span").map(text), ["コード 1. main.rs", "Rust"]);

    const code = sourceCode(figure);
    assert.ok(hasClass(code, "language-rust"));
    assert.equal(text(code), source + "\n");
    const lines = children(code, "span").filter((span) => hasClass(span, "line"));
    assert.deepEqual(lines.map((line) => line.properties.dataLine), ["8", "9", "10", "11"]);
    assert.ok(children(lines[1], "span").some(({ properties: { style } }) =>
        typeof style === "string" && style.includes("comment")));
});

test("標準では行番号を付けず、無題の1行にはヘッダーを付けない", async () => {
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
        ".+python/pkg/__init__.py+\n" + block("python", "pass"),
        ".+python/pkg/_example.pyi+\n" + block("python", "def f(): ..."),
        ".Cargo.toml\n" + block("toml", "[package]"),
        ".`Cargo.toml` の設定例\n" + block("toml", "[package]"),
        ".TypeScript の例\n" + block("typescript", "const n = 1;"),
    ].join("\n\n"));
    const captions = children(root, "figure").map((figure) => children(figure, "figcaption")[0]);
    const labels = captions.map((caption) => children(caption, "span"));
    assert.deepEqual(labels.map((parts) => parts.map(text)), [
        ["コード 1. python/pkg/__init__.py", "Python"],
        ["コード 2. python/pkg/_example.pyi", "Python"],
        ["コード 3. Cargo.toml", "TOML"],
        ["コード 4. Cargo.toml の設定例", "TOML"],
        ["コード 5. TypeScript の例", "TypeScript"],
    ]);
    assert.equal(children(labels[0][0], "code").length, 0);
    assert.equal(children(labels[1][0], "code").length, 0);
    assert.equal(children(labels[1][0], "wbr").length, 2);
    assert.equal(text(children(labels[3][0], "code")[0]), "Cargo.toml");
});

test("無題の抜粋で行番号の桁が増えても、本文を保ち番号欄の幅をそろえる", async () => {
    const source = "print(1)\nprint(2)";
    const [figure] = children(await render(block("python,linenums,start=999", source)), "figure");
    const code = sourceCode(figure);
    assert.equal(text(code), source + "\n");
    assert.deepEqual(children(code, "span").map((line) => line.properties.dataLine), ["999", "1000"]);
    assert.ok(typeof code.properties.style === "string");
    assert.match(code.properties.style, /--line-number-width:\s*4ch/);
    assert.deepEqual(children(figure, "figcaption").map(text), ["Python"]);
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
    for (const figure of figures) assert.equal(text(sourceCode(figure)), source + "\n");
    assert.equal(text(children(children(root, "div")[0], "pre")[0]), "one\ntwo");
    assert.deepEqual(elements(root, "annotation").map(text), ["x^2"]);
});
