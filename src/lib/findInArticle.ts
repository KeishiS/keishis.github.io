// 見出しや段落の中では、強調や構文の色分けで分割された文字列も続けて探す。
export function findInArticle(root: HTMLElement, query: string): Range[] {
    if (!query) return [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const groups: Text[][] = [];
    let previous: Element | null = null;
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const parent = node.parentElement!;
        if (parent.closest("button, [data-article-action], .hljs-ln-numbers, [aria-hidden=true]")) continue;
        const block = parent.closest("h2,h3,h4,h5,h6,p,li,dt,dd,th,td,pre,div,figcaption,summary");
        if (block !== previous || !groups.length) groups.push([]);
        groups[groups.length - 1].push(node as Text);
        previous = block;
    }

    const ranges: Range[] = [];
    // 大文字小文字の変換で文字数が変わる語も、元のテキスト上の位置を保つ。
    const term = new RegExp(query.replace(/[.*+?^$()|[\]{}\\]/g, "\\$&"), "giu");
    for (const nodes of groups) {
        const text = nodes.map((n) => n.data).join("");
        let i = 0;
        let start = 0;
        for (const match of text.matchAll(term)) {
            const pos = match.index;
            const range = new Range();
            while (start + nodes[i].length <= pos) start += nodes[i++].length;
            range.setStart(nodes[i], pos - start);
            const end = pos + match[0].length;
            while (start + nodes[i].length < end) start += nodes[i++].length;
            range.setEnd(nodes[i], end - start);
            ranges.push(range);
        }
    }
    return ranges;
}
