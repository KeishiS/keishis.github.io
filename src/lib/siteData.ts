import source from "../../info.json" with { type: "json" };
import type { Locale } from "@/i18n/utils";
import {
    parseInfoJson,
    publicationCategories,
    stackCategories,
    type Info,
    type PublicationSource,
} from "./infoSchema.ts";

const info = parseInfoJson(source);
const { profile, site } = info;

const socials = Object.entries(profile.social).flatMap(([key, url]) =>
    url ? [{ key, url }] : [],
);

export type SocialLink = (typeof socials)[number];

export function loadSiteChrome(locale: Locale = "ja") {
    return {
        site: {
            title: site[`title_${locale}`],
            description: site[`description_${locale}`],
            copyright: site.copyright,
        },
        socials,
    };
}

export function loadProfile(locale: Locale = "ja") {
    const affiliation = (entry: Info["profile"]["education"][number]) => ({
        role: entry.role,
        affiliation: entry.affiliation,
        duration: entry.duration,
        description: entry[`description_${locale}`],
        award: entry.custom?.award,
    });

    return {
        name: profile[`name_${locale}`],
        bio: profile[`bio_${locale}`],
        focus: profile[`focus_${locale}`],
        base: profile[`base_${locale}`],
        email: profile.email,
        social: profile.social,
        educations: profile.education.map(affiliation),
        experiences: profile.experience.map(affiliation),
        certifications: profile.certification.map(({ title, title_en, date }) => ({
            title: locale === "en" ? title_en ?? title : title,
            date,
        })),
        portfolios: profile.portfolio.map((item) => ({
            title: item.title,
            category: item.category,
            description: item[`description_${locale}`],
            url: item.url,
            featured: item.featured,
            techStack: stackCategories.flatMap((category) => {
                const items = item.tech_stack?.[category];
                return items?.length ? [{ category, items }] : [];
            }),
        })),
    };
}

export type Profile = ReturnType<typeof loadProfile>;
export type Portfolio = Profile["portfolios"][number];

function formatContainerName(paper: PublicationSource) {
    const title = paper["container-title"]?.trim();
    const short = paper["container-title-short"]?.trim();
    if (title && short) return paper.locale === "ja" ? `${title}（${short}）` : `${title} (${short})`;
    return title || paper["event-title"]?.trim() || short;
}

export function formatAuthorName(author: PublicationSource["author"][number], lang: Locale) {
    const { family, given, display } = author;
    return display ?? (lang === "ja" ? family + given : `${given} ${family}`);
}

function toPublication(paper: PublicationSource) {
    const [year, month] = paper.issued["date-parts"][0];
    return {
        title: paper.title,
        locale: paper.locale,
        author: paper.author.map((author) => formatAuthorName(author, paper.locale)),
        abstract: paper.abstract,
        URL: paper.URL,
        DOI: paper.DOI,
        container: formatContainerName(paper),
        year,
        month,
        award: paper.custom?.award,
        featured: paper.featured,
    };
}

export type Publication = ReturnType<typeof toPublication>;

export const publicationGroups = publicationCategories.map((category) => ({
    category,
    publications: info[category].map(toPublication),
}));

export function getFeaturedPublications(groups: typeof publicationGroups) {
    return groups
        .flatMap((group) => group.publications)
        .filter((publication) => publication.featured)
        .sort((a, b) => b.year - a.year || b.month - a.month);
}
