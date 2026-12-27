import type { Info, PublicationSource } from "../../src/lib/infoSchema.ts";

// 業績一覧の掲載順と、ホームでの選出・並べ替えを区別できるようにする。
export const paper: PublicationSource = {
    id: 1,
    type: "article-journal",
    locale: "en",
    title: "December",
    author: [{ family: "Doe", given: "Alex" }],
    "container-title": "Example Journal",
    issued: { "date-parts": [[2024, 12]] },
    abstract: "Abstract",
    featured: true,
};

export const info: Info = {
    site: {
        title_ja: "研究ノート", title_en: "Research notes",
        description_ja: "紹介", description_en: "About", copyright: "Example",
    },
    profile: {
        name_ja: "山田 花子", name_en: "Hanako Yamada",
        bio_ja: "自己紹介", bio_en: "Biography", social: {},
        experience: [{
            role: "Engineer", affiliation: "Company", duration: "2020–",
            description_ja: "開発", description_en: "Development",
        }],
        education: [{
            role: "Student", affiliation: "University", duration: "2016–2020",
            description_ja: "統計学", description_en: "Statistics",
        }],
        portfolio: [{
            title: "Demo", category: "Software", url: "https://example.org/", featured: true,
            description_ja: "計算ツール", description_en: "Calculator",
        }],
        certification: [],
    },
    journal_paper: [
        paper,
        { ...paper, id: 2, title: "April", issued: { "date-parts": [[2025, 4]] } },
        { ...paper, id: 3, title: "Other", issued: { "date-parts": [[2026, 1]] }, featured: false },
    ],
    international_conference: [{
        ...paper, id: 4, title: "January", type: "paper-conference", issued: { "date-parts": [[2025, 1]] },
        "container-title": undefined, "event-title": "Example Conference",
    }],
    refereed_international_conference: [],
    domestic_workshop: [],
};
