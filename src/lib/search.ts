export interface SearchEntry {
    url: string;
    title: string;
    description: string;
    keywords: string;
    text: string;
}

const normalize = (text: string) => text.normalize("NFKC").toLowerCase();

export function searchPosts(entries: SearchEntry[], query: string) {
    // 「AIエージェント」と「AI エージェント」を同じ検索語として扱う。
    const terms = normalize(query)
        .replace(/[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}ー](?=[a-z])/gu, "$& ")
        .replace(/[a-z](?=[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}ー])/gu, "$& ")
        .split(/\s+/)
        .filter(Boolean);
    if (!terms.length) return [];

    return entries.flatMap((entry) => {
        const title = normalize(entry.title);
        const meta = normalize(entry.keywords + " " + entry.description);
        const text = normalize(entry.text);
        let score = 0;
        let match = -1;
        for (const term of terms) {
            const offset = text.indexOf(term);
            if (title.includes(term)) score += 3;
            else if (meta.includes(term)) score += 1;
            else if (offset < 0) return [];
            if (match < 0 && offset >= 0) match = offset;
        }

        const start = Math.max(0, match - 35);
        const excerpt = match < 0 ? entry.description :
            (start ? "…" : "") + entry.text.slice(start, start + 120) +
            (start + 120 < entry.text.length ? "…" : "");
        return [{ url: entry.url, title: entry.title, score, excerpt }];
    }).sort((a, b) => b.score - a.score);
}
