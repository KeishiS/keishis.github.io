import { defaultLang } from "../i18n/ui.ts";
import { locales, type Locale } from "../i18n/utils.ts";

export const siteUrl = "https://www.keishis.me";

export function homePath(lang: Locale): string {
    return lang === defaultLang ? "/" : `/${lang}/`;
}

// 固定ページの日本語版はルート直下、英語版は /en/ に置く。
export function localizedPages() {
    return locales.map((lang) => ({
        params: { prefix: lang === defaultLang ? undefined : lang },
        props: { lang },
    }));
}

export function publicationsPath(lang: Locale) {
    return `${homePath(lang)}publications/`;
}

export function portfolioPath(lang: Locale) {
    return `${homePath(lang)}portfolio/`;
}

export function blogPath(lang: Locale) {
    return `/${lang}/blog/`;
}

export function postPath(lang: Locale, slug: string) {
    return `${blogPath(lang)}${slug}/`;
}

export function tagPath(lang: Locale, tag: string) {
    return `${blogPath(lang)}tag/${encodeURIComponent(tag)}/`;
}

export const categories = ["technical", "research", "review", "diary", "essay"] as const;
export type Category = (typeof categories)[number];

export function categoryPath(lang: Locale, category: Category) {
    return `${blogPath(lang)}category/${category}/`;
}
