import type { Element, Root } from "hast";
import { fromHtml } from "hast-util-from-html";
import { toHtml } from "hast-util-to-html";
import { h } from "hastscript";
import { bundledLanguagesInfo, codeToHast, createCssVariablesTheme } from "shiki";

const theme = createCssVariablesTheme({ fontStyle: false });

// AdocWeave の原文、ID、キャプションを保ち、同じ HTML ツリーに Shiki の色分けを加える。
export async function renderCodeBlocks(html: string) {
    const tree = fromHtml(html, { fragment: true });
    await visit(tree);
    return toHtml(tree);
}

function childElement(parent: Element, tag: string) {
    return parent.children.find((child): child is Element => child.type === "element" && child.tagName === tag);
}

async function visit(parent: Root | Element) {
    for (const [index, node] of parent.children.entries()) {
        if (node.type !== "element") continue;
        const pre = node.tagName === "figure" ? childElement(node, "pre") : node;
        if (pre?.tagName !== "pre") {
            await visit(node);
            continue;
        }
        const code = childElement(pre, "code");
        if (pre.properties.dataMathLanguage || !code) continue;

        // タイトルや行番号のないコードには元の figure がない。
        const figure = node.tagName === "figure" ? node : h("figure.source-block", pre);
        parent.children[index] = figure;
        await renderBlock(figure, pre, code);
    }
}

async function renderBlock(figure: Element, pre: Element, code: Element) {
    const text = code.children[0];
    if (text?.type !== "text" || code.children.length !== 1) return;
    const source = text.value;
    const lineCount = source.replace(/\n$/, "").split("\n").length;
    const id = String(code.properties.className ?? "").replace(/^language-/, "").toLowerCase();
    const language = bundledLanguagesInfo.find((lang) => lang.id === id || lang.aliases?.includes(id));
    const start = pre.properties.dataLineNumbers === "true" ? Number(pre.properties.dataLineStart ?? 1) : null;
    if (start !== null) {
        const digits = String(start + lineCount - 1).length;
        code.properties.style = `--line-number-width:${digits}ch`;
    }

    await codeToHast(source, {
        lang: language?.id ?? "text",
        theme,
        mergeSameStyleTokens: true,
        transformers: [{
            line(node, line) {
                if (start !== null) node.properties.dataLine = start + line - 1;
            },
            code(node) {
                // 末尾の改行はコピー用に残し、その後の空の行要素だけを省く。
                if (source.endsWith("\n")) node.children.pop();
                code.children = node.children;
            },
        }],
    });

    const label = id === "bash" ? "Bash" : language?.name ?? id;
    setCaption(figure, label === "text" ? "" : label, lineCount);
}

function setCaption(figure: Element, language: string, lineCount: number) {
    const caption = childElement(figure, "figcaption");
    if (!caption) {
        if (lineCount > 1) figure.children.unshift(h("figcaption", h("span.code-language", language || "Text")));
        return;
    }

    // 「TypeScript の例」のようにタイトルに含まれる言語名は繰り返さない。
    const named = caption.children.some((part) => part.type === "text"
        && part.value.toLowerCase().split(/[^a-z0-9+#]+/).includes(language.toLowerCase()));
    caption.children = [h("span.code-title", caption.children)];
    if (language && !named) caption.children.push(h("span.code-language", language));
}
