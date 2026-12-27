import type { Element, Root, RootContent } from "hast";
import { fromHtml } from "hast-util-from-html";
import { toHtml } from "hast-util-to-html";
import { useTranslations, type Locale } from "../../i18n/utils.ts";
import { renderCodeBlock } from "./codeBlocks.ts";

function hasClass(node: Element, name: string) {
    const classes = node.properties.className;
    return Array.isArray(classes) && classes.includes(name);
}

// AdocWeave が和文の直後のリンクから取り除く空白を、表示名が英字で始まるときだけ補う。
function restoreLinkSpace(link: Element, previous: RootContent | undefined) {
    if (previous?.type !== "text" || !/[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}ー]$/u.test(previous.value)) return;
    let first = link.children[0];
    while (first?.type === "element") first = first.children[0];
    if (first?.type === "text" && /^[A-Za-z]/.test(first.value)) previous.value += " ";
}

// AdocWeave の出力を一度だけ解析し、記事で使う要素を整える。
export async function renderArticleHtml(html: string, lang: Locale) {
    const t = useTranslations(lang);
    const tree = fromHtml(html, { fragment: true });

    async function visit(parent: Root | Element) {
        for (const [index, node] of parent.children.entries()) {
            if (node.type !== "element") continue;
            if (lang === "ja" && node.tagName === "a") restoreLinkSpace(node, parent.children[index - 1]);
            if (node.tagName === "pre" || hasClass(node, "source-block")) {
                parent.children[index] = await renderCodeBlock(node);
            } else if (hasClass(node, "checklist-marker")) {
                const marker = node.children[0];
                if (marker?.type !== "text" || !["☑", "☐"].includes(marker.value)) continue;
                const checked = marker.value === "☑";
                node.children = [];
                node.properties.role = "img";
                node.properties.ariaLabel = t(checked ? "post.checked" : "post.unchecked");
                node.properties.dataChecked = String(checked);
            } else if (node.tagName === "code" && !node.properties.dataMathLanguage
                && parent.type === "element" && hasClass(parent, "role-shortcuts")) {
                node.tagName = "kbd";
            } else {
                await visit(node);
            }
        }
    }

    await visit(tree);
    return toHtml(tree, { characterReferences: { useNamedReferences: true } });
}
