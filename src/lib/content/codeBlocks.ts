import type { Element } from "hast";
import { h } from "hastscript";
import { bundledLanguagesInfo, codeToHast, createCssVariablesTheme } from "shiki";

const theme = createCssVariablesTheme({ fontStyle: false });

function childElement(parent: Element, tag: string) {
    return parent.children.find((child): child is Element => child.type === "element" && child.tagName === tag);
}

export async function renderCodeBlock(node: Element) {
    const pre = node.tagName === "figure" ? childElement(node, "pre") : node;
    if (!pre || pre.properties.dataMathLanguage) return node;
    const code = childElement(pre, "code");
    if (!code) return node;

    // タイトルや行番号のないコードには元の figure がない。
    const figure = node.tagName === "figure" ? node : h("figure.source-block", pre);
    const text = code.children[0];
    if (text?.type !== "text" || code.children.length !== 1) return figure;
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
    return figure;
}

function setCaption(figure: Element, language: string, lineCount: number) {
    const caption = childElement(figure, "figcaption");
    if (!caption) {
        if (lineCount > 1) figure.children.unshift(h("figcaption", h("span.code-language", language || "Text")));
        return;
    }

    // 「TypeScript の例」では言語名を省く。ディレクトリ名や拡張子は言語の説明に含めない。
    const named = caption.children.some((part) => part.type === "text"
        && part.value.toLowerCase().split(/[^a-z0-9+#./_-]+/).includes(language.toLowerCase()));
    // 長いファイル名の途中よりも、ディレクトリの区切りを優先して折り返す。
    const title = caption.children.map((part) => {
        if (part.type !== "text") return part;
        return part.value.split("/").flatMap((name, index) => index ? ["/", h("wbr"), name] : [name]);
    });
    caption.children = [h("span.code-title", title)];
    if (language && !named) caption.children.push(h("span.code-language", language));
}
