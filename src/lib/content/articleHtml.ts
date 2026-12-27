import type { Element, Root, RootContent } from "hast";
import { fromHtml } from "hast-util-from-html";
import { toHtml } from "hast-util-to-html";
import { useTranslations, type Locale } from "../../i18n/utils.ts";
import { renderMath } from "../math.ts";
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

function renderChecklistMarker(node: Element, lang: Locale) {
    const marker = node.children[0];
    if (marker?.type !== "text" || !["☑", "☐"].includes(marker.value)) return;
    const checked = marker.value === "☑";
    const t = useTranslations(lang);
    node.children = [];
    node.properties.role = "img";
    node.properties.ariaLabel = t(checked ? "post.checked" : "post.unchecked");
    node.properties.dataChecked = String(checked);
}

// AdocWeave の文中の式は code、別行の式は pre > code に入る。
function formula(node: Element) {
    const display = node.tagName === "pre";
    const first = node.children[0];
    const source = display && first?.type === "element" ? first.children[0] : first;
    if (source?.type !== "text") throw new Error("LaTeX の数式が空です。");
    const html = renderMath(source.value, display);
    const [result] = fromHtml(html, { fragment: true }).children;
    if (result?.type !== "element") throw new Error("KaTeX の出力が不正です。");
    if (node.properties.id) result.properties.id = node.properties.id;
    return result;
}

export async function renderArticleHtml(html: string, lang: Locale) {
    const tree = fromHtml(html, { fragment: true });

    async function visit(parent: Root | Element, shortcuts = false) {
        for (const [index, node] of parent.children.entries()) {
            if (node.type !== "element") continue;
            if (node.properties.dataMathLanguage) {
                if (hasClass(node, "math-latex")) parent.children[index] = formula(node);
            } else if (node.tagName === "pre" || hasClass(node, "source-block")) {
                parent.children[index] = await renderCodeBlock(node);
            } else if (node.tagName === "code") {
                if (shortcuts) node.tagName = "kbd";
            } else if (hasClass(node, "checklist-marker")) {
                renderChecklistMarker(node, lang);
            } else {
                if (lang === "ja" && node.tagName === "a") restoreLinkSpace(node, parent.children[index - 1]);
                // タイトル付きの段落では外枠にロールが付く。タイトル自体は対象外。
                await visit(node, hasClass(node, "role-shortcuts") || (shortcuts && !hasClass(node, "title")));
            }
        }
    }

    await visit(tree);
    return toHtml(tree);
}
