import type { Element, Nodes, Parent } from "hast";

// children は直下の要素、elements はすべての子孫要素を文書順に返す。
export function children(node: Parent, tag: string): Element[] {
    return node.children.filter((child): child is Element => child.type === "element" && child.tagName === tag);
}

export function elements(node: Parent, tag?: string) {
    const result: Element[] = [];
    function visit(parent: Parent) {
        for (const child of parent.children) {
            if (child.type !== "element") continue;
            if (!tag || child.tagName === tag) result.push(child);
            visit(child);
        }
    }
    visit(node);
    return result;
}

export function hasClass(node: Element, name: string) {
    const classes = node.properties.className;
    return Array.isArray(classes) && classes.includes(name);
}

export function text(node: Nodes): string {
    if (node.type === "text") return node.value;
    return "children" in node ? node.children.map(text).join("") : "";
}
