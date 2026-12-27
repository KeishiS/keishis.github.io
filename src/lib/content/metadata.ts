import type { DocumentView, SearchTextSegment } from "@adocweave/wasm";

export function articleHeadings({ structure }: DocumentView) {
    return structure.headings
        .filter(({ tocIncluded, level }) => tocIncluded && (level === 1 || level === 2))
        .map(({ id, level, displayTitle }) => ({
            id,
            level: level + 1,
            text: displayTitle,
        }));
}

// 日本語と英語が混ざる技術記事でも、英単語を文字数に重複して数えない。
export function readingMinutes(segments: SearchTextSegment[]): number {
    const prose = segments
        .filter(({ kind }) => kind === "prose")
        .map(({ text }) => text)
        .join("\n");
    const japanese = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}ー]/gu;
    const chars = prose.match(japanese)?.length ?? 0;
    const words = prose.replace(japanese, " ").match(/[\p{L}\p{N}]+/gu)?.length ?? 0;
    return Math.max(1, Math.ceil(chars / 500 + words / 220));
}
