import type { DocumentView } from "@adocweave/wasm";

export function articleHeadings({ structure }: DocumentView) {
    return structure.headings
        .filter(({ tocIncluded, level }) => tocIncluded && (level === 1 || level === 2))
        .map(({ id, level, displayTitle }) => ({
            id,
            level: level + 1,
            text: displayTitle,
        }));
}
