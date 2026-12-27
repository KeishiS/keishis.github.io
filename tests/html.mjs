// HAST の要素・属性・表示テキストで照合し、HTML の字下げや文字参照の形式に依存しない。
export function children(node, tag) {
    return node.children.filter((child) => child.tagName === tag);
}

export function elements(node, tag) {
    const result = [];
    function visit(parent) {
        for (const child of parent.children) {
            if (child.type !== "element") continue;
            if (!tag || child.tagName === tag) result.push(child);
            visit(child);
        }
    }
    visit(node);
    return result;
}

export function text(node) {
    if (node.type === "text") return node.value;
    return node.children?.map(text).join("") ?? "";
}
