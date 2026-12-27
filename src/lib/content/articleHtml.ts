import type { Element, Parents } from "hast";
import { fromHtml } from "hast-util-from-html";
import { toHtml } from "hast-util-to-html";
import { useTranslations, type Locale } from "../../i18n/utils.ts";
import { hasClass, text } from "../html.ts";
import { renderMath } from "../math.ts";
import { renderCodeBlock } from "./codeBlocks.ts";

function formula(node: Element) {
    const source = text(node);
    if (!source.trim()) throw new Error("LaTeX の数式が空です。");
    const html = renderMath(source, node.properties.dataMathDisplay === "block");
    const [result] = fromHtml(html, { fragment: true }).children;
    if (result?.type !== "element") throw new Error("KaTeX の出力が不正です。");
    if (node.properties.id) result.properties.id = node.properties.id;
    return result;
}

export async function renderArticleHtml(html: string, lang: Locale) {
    const tree = fromHtml(html, { fragment: true });
    const t = useTranslations(lang);

    async function visit(parent: Parents) {
        for (const [index, node] of parent.children.entries()) {
            if (node.type !== "element") continue;
            if (node.properties.dataMathLanguage === "latexmath") {
                parent.children[index] = formula(node);
            } else if (node.tagName === "pre" || hasClass(node, "source-block")) {
                parent.children[index] = await renderCodeBlock(node);
            } else if (hasClass(node, "checklist-marker")) {
                // 記号は CSS で描画し、読み上げには記事の言語を使う。
                node.children = [];
                node.properties.role = "img";
                node.properties.ariaLabel = t(node.properties.dataChecked === "true" ? "post.checked" : "post.unchecked");
            } else {
                await visit(node);
            }
        }
    }

    await visit(tree);
    return toHtml(tree);
}
